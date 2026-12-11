import prisma from "../db/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const getDashboardStats = asyncHandler(async (req, res) => {
    const isAdmin = req.user.role === "BILLING_ADMIN";

    // Admin sees all invoices.
    // Manager sees owned and collaborated subscriptions.
    const accessFilter = isAdmin
        ? {}
        : {
            subscription: {
                is: {
                    OR: [
                        { ownerId: req.user.id },
                        {
                            collaborators: {
                                some: { userId: req.user.id }
                            }
                        }
                    ]
                }
            }
        };

    const now = new Date();

    const startOfMonth = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        1
    ));

    const startOfNextMonth = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth() + 1,
        1
    ));

    const today = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
    ));

    // 1. Invoices issued this month
    // Includes invoices that have already been paid.
    const issuedThisMonth = await prisma.invoice.count({
        where: {
            ...accessFilter,
            issuedAt: {
                gte: startOfMonth,
                lt: startOfNextMonth
            }
        }
    });

    // 2. Revenue collected this month
    const collected = await prisma.invoice.aggregate({
        where: {
            ...accessFilter,
            status: "PAID",
            paidAt: {
                gte: startOfMonth,
                lt: startOfNextMonth
            }
        },
        _sum: { amount: true }
    });

    // 3. Total receivables
    const receivables = await prisma.invoice.aggregate({
        where: {
            ...accessFilter,
            status: "ISSUED"
        },
        _sum: { amount: true }
    });

    // 4. Overdue invoices
    const overdueInvoices = await prisma.invoice.count({
        where: {
            ...accessFilter,
            status: "ISSUED",
            dueDate: { lt: today }
        }
    });

    // 5. Breakdown by status
    const statusData = await prisma.invoice.groupBy({
        by: ["status"],
        where: accessFilter,
        _count: { _all: true }
    });

    const statusBreakdown = statusData.map((item) => ({
        status: item.status,
        count: item._count._all
    }));

    // 6. Breakdown by plan
    const invoices = await prisma.invoice.findMany({
        where: accessFilter,
        select: {
            subscription: {
                select: { planName: true }
            }
        }
    });

    const planCounts = {};

    invoices.forEach((invoice) => {
        const plan = invoice.subscription.planName;
        planCounts[plan] = (planCounts[plan] || 0) + 1;
    });

    const planBreakdown = Object.entries(planCounts).map(
        ([planName, count]) => ({
            planName,
            count
        })
    );

    // 7. Revenue collected per week for the last 8 weeks
    const startOfCurrentWeek = new Date(today);
    const day = startOfCurrentWeek.getUTCDay();

    startOfCurrentWeek.setUTCDate(
        startOfCurrentWeek.getUTCDate() - ((day + 6) % 7)
    );

    const startOfEightWeeks = new Date(startOfCurrentWeek);
    startOfEightWeeks.setUTCDate(
        startOfEightWeeks.getUTCDate() - 49
    );

    const weeklyInvoices = await prisma.invoice.findMany({
        where: {
            ...accessFilter,
            status: "PAID",
            paidAt: {
                gte: startOfEightWeeks,
                lt: new Date(
                    startOfCurrentWeek.getTime() + 7 * 86400000
                )
            }
        },
        select: {
            amount: true,
            paidAt: true
        }
    });

    const weeklyRevenue = Array.from({ length: 8 }, (_, index) => {
        const weekStart = new Date(startOfEightWeeks);
        weekStart.setUTCDate(weekStart.getUTCDate() + index * 7);

        return {
            weekStart: weekStart.toISOString().slice(0, 10),
            revenueCents: 0
        };
    });

    weeklyInvoices.forEach((invoice) => {
        const invoiceDate = new Date(invoice.paidAt);

        const difference = Math.floor(
            (invoiceDate - startOfEightWeeks) / (7 * 86400000)
        );

        if (difference >= 0 && difference < 8) {
            weeklyRevenue[difference].revenueCents += Math.round(
                Number(invoice.amount) * 100
            );
        }
    });

    const formattedWeeklyRevenue = weeklyRevenue.map((week) => ({
        weekStart: week.weekStart,
        revenue: (week.revenueCents / 100).toFixed(2)
    }));

    // 8. Send dashboard response
    return res.status(200).json(
        new ApiResponse(
            200,
            {
                issuedThisMonth,
                collectedThisMonth:
                    collected._sum.amount?.toFixed(2) || "0.00",
                totalReceivables:
                    receivables._sum.amount?.toFixed(2) || "0.00",
                overdueInvoices,
                statusBreakdown,
                planBreakdown,
                weeklyRevenue: formattedWeeklyRevenue
            },
            "Dashboard statistics fetched successfully."
        )
    );
});


export { getDashboardStats };
