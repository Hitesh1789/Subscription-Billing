import prisma from "../db/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

// Get overdue alerts visible to the logged-in user
const getOverdueAlerts = asyncHandler(async (req, res) => {
    const isAdmin = req.user.role === "BILLING_ADMIN";

    const now = new Date();
    const today = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
    ));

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

    const alerts = await prisma.invoice.findMany({
        where: {
            ...accessFilter,
            status: "ISSUED",
            dueDate: { lt: today },
            alertDismissedForDueDate: null
        },
        include: {
            subscription: {
                select: {
                    customerName: true,
                    billingEmail: true,
                    planName: true
                }
            }
        },
        orderBy: { dueDate: "asc" }
    });

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                count: alerts.length,
                alerts
            },
            "Overdue alerts fetched successfully."
        )
    );
});

// Only billing admin can dismiss an overdue alert
const dismissOverdueAlert = asyncHandler(async (req, res) => {
    const { invoiceId } = req.params;

    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(
            403,
            "Only billing admins can dismiss overdue alerts."
        );
    }

    const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId }
    });

    if (!invoice) {
        throw new ApiError(404, "Invoice not found.");
    }

    const now = new Date();
    const today = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
    ));

    if (
        invoice.status !== "ISSUED" ||
        invoice.dueDate >= today
    ) {
        throw new ApiError(
            400,
            "Only overdue issued invoices can be dismissed."
        );
    }

    if (
        invoice.alertDismissedForDueDate &&
        invoice.alertDismissedForDueDate.getTime() ===
        invoice.dueDate.getTime()
    ) {
        throw new ApiError(400, "This alert is already dismissed.");
    }

    await prisma.$transaction(async (tx) => {
        const result = await tx.invoice.updateMany({
            where: {
                id: invoiceId,
                status: "ISSUED",
                dueDate: invoice.dueDate,
                alertDismissedForDueDate: null
            },
            data: {
                alertDismissedForDueDate: invoice.dueDate
            }
        });

        if (result.count !== 1) {
            throw new ApiError(
                409,
                "Invoice changed. Please try again."
            );
        }

        await tx.invoiceEvent.create({
            data: {
                invoiceId,
                type: "ALERT_DISMISSED",
                note: "Overdue alert dismissed.",
                actorId: req.user.id
            }
        });
    });

    return res.status(200).json(
        new ApiResponse(
            200,
            null,
            "Overdue alert dismissed successfully."
        )
    );
});

export {
    getOverdueAlerts,
    dismissOverdueAlert
};
