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
    const includeArchived = req.query.includeArchived === "true";


    const where = {
        archivedAt: includeArchived ? { not: null } : null,
        ...(req.user.role !== "BILLING_ADMIN" && {
            OR: [
                { ownerId: req.user.id },
                {
                    collaborators: {
                        some: { userId: req.user.id }
                    }
                }
            ]
        })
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

const updateSubscription = asyncHandler(async (req, res) => {
    const { subscriptionId } = req.params;

    const {
        customerName,
        billingEmail,
        planName,
        billingCycle,
        price,
        startDate
    } = req.body;

    const subscription = await prisma.subscription.findUnique({
        where: { id: subscriptionId }
    });

    if (!subscription) {
        throw new ApiError(404, "Subscription not found.");
    }

    // Check permission
    const isAdmin = req.user.role === "BILLING_ADMIN";
    const isOwner = subscription.ownerId === req.user.id;

    const isCollaborator = await prisma.subscriptionCollaborator.findUnique({
        where: {
            subscriptionId_userId: {
                subscriptionId,
                userId: req.user.id
            }
        }
    });

    if (!isAdmin && !isOwner && !isCollaborator) {
        throw new ApiError(403, "You cannot edit this subscription.");
    }

    const updatedSubscription = await prisma.subscription.update({
        where: { id: subscriptionId },
        data: {
            ...(customerName !== undefined && { customerName: customerName.trim() }),
            ...(billingEmail !== undefined && { billingEmail: billingEmail.trim().toLowerCase() }),
            ...(planName !== undefined && { planName: planName.trim() }),
            ...(billingCycle !== undefined && { billingCycle }),
            ...(price !== undefined && { price: String(price) }),
            ...(startDate !== undefined && { startDate: new Date(startDate) })
        }
    });

    return res.status(200).json(
        new ApiResponse(200, { subscription: updatedSubscription }, "Subscription updated successfully.")
    );
});

const archiveSubscription = asyncHandler(async (req, res) => {
    const { subscriptionId } = req.params;

    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(403, "Only billing admins can archive subscriptions.");
    }

    const subscription = await prisma.subscription.findUnique({
        where: { id: subscriptionId }
    });

    if (!subscription) {
        throw new ApiError(404, "Subscription not found.");
    }

    if (subscription.archivedAt) {
        throw new ApiError(400, "Subscription is already archived.");
    }

    const archivedSubscription = await prisma.subscription.update({
        where: { id: subscriptionId },
        data: { archivedAt: new Date() }
    });

    return res.status(200).json(
        new ApiResponse(200, { subscription: archivedSubscription }, "Subscription archived successfully.")
    );
});

const restoreSubscription = asyncHandler(async (req, res) => {
    const { subscriptionId } = req.params;

    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(403, "Only billing admins can restore subscriptions.");
    }

    const subscription = await prisma.subscription.findUnique({
        where: { id: subscriptionId }
    });

    if (!subscription) {
        throw new ApiError(404, "Subscription not found.");
    }

    if (!subscription.archivedAt) {
        throw new ApiError(400, "Subscription is not archived.");
    }

    const restoredSubscription = await prisma.subscription.update({
        where: { id: subscriptionId },
        data: { archivedAt: null }
    });

    return res.status(200).json(
        new ApiResponse(200, { subscription: restoredSubscription }, "Subscription restored successfully.")
    );
});

const addCollaborator = asyncHandler(async (req, res) => {
    const { subscriptionId } = req.params;
    const { userId } = req.body;

    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(403, "Only billing admins can add collaborators.");
    }

    const subscription = await prisma.subscription.findUnique({
        where: { id: subscriptionId }
    });

    if (!subscription) {
        throw new ApiError(404, "Subscription not found.");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId }
    });

    if (!user || user.role !== "ACCOUNT_MANAGER") {
        throw new ApiError(400, "Collaborator must be an account manager.");
    }

    if (subscription.ownerId === userId) {
        throw new ApiError(400, "Subscription owner cannot be a collaborator.");
    }

    const existing = await prisma.subscriptionCollaborator.findUnique({
        where: {
            subscriptionId_userId: { subscriptionId, userId }
        }
    });

    if (existing) {
        throw new ApiError(409, "User is already a collaborator.");
    }

    const collaborator = await prisma.subscriptionCollaborator.create({
        data: {
            subscriptionId,
            userId,
            addedById: req.user.id
        }
    });

    return res.status(201).json(
        new ApiResponse(201, { collaborator }, "Collaborator added successfully.")
    );
});

const removeCollaborator = asyncHandler(async (req, res) => {
    const { subscriptionId, userId } = req.params;

    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(403, "Only billing admins can remove collaborators.");
    }

    const collaborator = await prisma.subscriptionCollaborator.findUnique({
        where: {
            subscriptionId_userId: { subscriptionId, userId }
        }
    });

    if (!collaborator) {
        throw new ApiError(404, "Collaborator not found.");
    }

    await prisma.subscriptionCollaborator.delete({
        where: {
            subscriptionId_userId: { subscriptionId, userId }
        }
    });

    return res.status(200).json(
        new ApiResponse(200, {}, "Collaborator removed successfully.")
    );
});

export { createSubscription, getSubscriptions, updateSubscription, archiveSubscription, restoreSubscription, addCollaborator, removeCollaborator };