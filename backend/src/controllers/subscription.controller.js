import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import prisma from "../db/prisma.js";

const createSubscription = asyncHandler(async (req, res) => {
    const {
        customerName,
        billingEmail,
        planName,
        billingCycle,
        price,
        startDate,
        ownerId
    } = req.body;

    if (
        !customerName || !billingEmail || !planName ||
        !billingCycle || price === undefined || !startDate
    ) {
        throw new ApiError(400, "All subscription fields are required.");
    }

    if (!["MONTHLY", "ANNUAL"].includes(billingCycle)) {
        throw new ApiError(400, "Invalid billing cycle.");
    }

    if (!/^\d+(\.\d{1,2})?$/.test(String(price)) || Number(price) <= 0) {
        throw new ApiError(400, "Price must be a positive amount with up to 2 decimals.");
    }

    const parsedStartDate = new Date(startDate);

    if (Number.isNaN(parsedStartDate.getTime())) {
        throw new ApiError(400, "Invalid start date.");
    }

    // Account managers can only create subscriptions for themselves.
    const assignedOwnerId =
        req.user.role === "BILLING_ADMIN" ? ownerId : req.user.id;

    if (!assignedOwnerId) {
        throw new ApiError(400, "Owner is required.");
    }

    const owner = await prisma.user.findUnique({
        where: { id: assignedOwnerId },
        select: { id: true, role: true }
    });

    if (!owner || owner.role !== "ACCOUNT_MANAGER") {
        throw new ApiError(400, "Owner must be an account manager.");
    }

    const subscription = await prisma.subscription.create({
        data: {
            customerName: customerName.trim(),
            billingEmail: billingEmail.trim().toLowerCase(),
            planName: planName.trim(),
            billingCycle,
            price: String(price),
            startDate: parsedStartDate,
            ownerId: assignedOwnerId
        }
    });

    return res.status(201).json(
        new ApiResponse(201, { subscription }, "Subscription created successfully.")
    );
});

const getSubscriptions = asyncHandler(async (req, res) => {
    const where =
        req.user.role === "BILLING_ADMIN"
            ? {}
            : {
                OR: [
                    { ownerId: req.user.id },
                    {
                        collaborators: {
                            some: { userId: req.user.id }
                        }
                    }
                ]
            };

    const subscriptions = await prisma.subscription.findMany({
        where,
        include: {
            owner: {
                select: {
                    id: true,
                    name: true,
                    email: true
                }
            },
            collaborators: {
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true
                        }
                    }
                }
            }
        },
        orderBy: { createdAt: "desc" }
    });

    return res.status(200).json(
        new ApiResponse(200, { subscriptions }, "Subscriptions fetched successfully.")
    );
});

export { createSubscription, getSubscriptions };