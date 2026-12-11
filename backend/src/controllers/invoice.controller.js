import prisma from "../db/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const isValidDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
};

const toDate = (value) =>
    new Date(`${value}T00:00:00.000Z`);

const validateAmount = (amount) =>
    /^\d{1,10}(\.\d{1,2})?$/.test(String(amount)) &&
    Number(amount) > 0;

const getInvoiceForUser = async (invoiceId, user) => {
    const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: { subscription: true }
    });

    if (!invoice) {
        throw new ApiError(404, "Invoice not found.");
    }

    const isAdmin = user.role === "BILLING_ADMIN";
    const isOwner = invoice.subscription.ownerId === user.id;

    const collaboration = await prisma.subscriptionCollaborator.findUnique({
        where: {
            subscriptionId_userId: {
                subscriptionId: invoice.subscriptionId,
                userId: user.id
            }
        }
    });

    if (!isAdmin && !isOwner && !collaboration) {
        throw new ApiError(403, "You cannot access this invoice.");
    }

    return invoice;
};

const createInvoice = asyncHandler(async (req, res) => {
    const {
        subscriptionId,
        periodStart,
        periodEnd,
        amount,
        dueDate
    } = req.body;

    // 1. Validate required fields
    if (
        !subscriptionId ||
        !periodStart ||
        !periodEnd ||
        amount === undefined ||
        !dueDate
    ) {
        throw new ApiError(400, "All invoice fields are required.");
    }

    // 2. Validate dates using the common helper
    if (
        !isValidDate(periodStart) ||
        !isValidDate(periodEnd) ||
        !isValidDate(dueDate)
    ) {
        throw new ApiError(400, "Dates must be valid YYYY-MM-DD values.");
    }

    if (periodStart > periodEnd) {
        throw new ApiError(400, "Period start cannot be after period end.");
    }

    // 3. Validate amount using the common helper
    if (!validateAmount(amount)) {
        throw new ApiError(
            400,
            "Amount must be positive with up to 2 decimal places."
        );
    }

    // 4. Find subscription
    const subscription = await prisma.subscription.findUnique({
        where: { id: subscriptionId }
    });

    if (!subscription) {
        throw new ApiError(404, "Subscription not found.");
    }

    if (subscription.archivedAt) {
        throw new ApiError(
            400,
            "Cannot create invoices for an archived subscription."
        );
    }

    // 5. Check user permission
    const isAdmin = req.user.role === "BILLING_ADMIN";
    const isOwner = subscription.ownerId === req.user.id;

    const collaboration = await prisma.subscriptionCollaborator.findUnique({
        where: {
            subscriptionId_userId: {
                subscriptionId,
                userId: req.user.id
            }
        }
    });

    if (!isAdmin && !isOwner && !collaboration) {
        throw new ApiError(
            403,
            "You cannot create invoices for this subscription."
        );
    }

    // 6. Check for an existing non-void invoice
    const existingInvoice = await prisma.invoice.findFirst({
        where: {
            subscriptionId,
            periodStart: toDate(periodStart),
            status: { not: "VOID" }
        }
    });

    if (existingInvoice) {
        throw new ApiError(
            409,
            "An invoice already exists for this billing period."
        );
    }

    // 7. Create invoice and timeline event together
    try {
        const invoice = await prisma.$transaction(async (tx) => {
            const newInvoice = await tx.invoice.create({
                data: {
                    subscriptionId,
                    periodStart: toDate(periodStart),
                    periodEnd: toDate(periodEnd),
                    amount: String(amount),
                    dueDate: toDate(dueDate),
                    status: "DRAFT",
                    createdById: req.user.id
                }
            });

            await tx.invoiceEvent.create({
                data: {
                    invoiceId: newInvoice.id,
                    type: "CREATED",
                    actorId: req.user.id,
                    note: "Invoice created."
                }
            });

            return newInvoice;
        });

        return res.status(201).json(
            new ApiResponse(201, invoice, "Invoice created successfully.")
        );

    } catch (error) {
        // Handle duplicate invoice conflicts from the database index
        if (error.code === "P2002") {
            throw new ApiError(
                409,
                "An invoice already exists for this billing period."
            );
        }

        throw error;
    }
});

const getInvoices = asyncHandler(async (req, res) => {
    const {
        search,
        status,
        overdue,
        ownerId,
        sortBy = "dueDate",
        sortOrder = "asc",
        page = "1",
        limit = "10"
    } = req.query;

    // 1. Validate pagination
    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
        !Number.isInteger(pageNumber) ||
        pageNumber < 1 ||
        !Number.isInteger(limitNumber) ||
        limitNumber < 1 ||
        limitNumber > 100
    ) {
        throw new ApiError(400, "Invalid pagination values.");
    }

    // 2. Validate status
    const allowedStatuses = ["DRAFT", "ISSUED", "PAID", "VOID"];

    if (status && !allowedStatuses.includes(status)) {
        throw new ApiError(400, "Invalid invoice status.");
    }

    // 3. Validate sorting
    if (!["dueDate", "amount", "status"].includes(sortBy)) {
        throw new ApiError(400, "Invalid sort field.");
    }

    if (!["asc", "desc"].includes(sortOrder)) {
        throw new ApiError(400, "Invalid sort order.");
    }

    // 4. Validate overdue filter
    if (
        overdue !== undefined &&
        !["true", "false"].includes(overdue)
    ) {
        throw new ApiError(400, "Invalid overdue filter.");
    }

    // 5. Get today's date in UTC
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    // 6. Build subscription filters
    const subscriptionConditions = [];
    const conditions = [];

    if (search) {
        subscriptionConditions.push({
            OR: [
                {
                    customerName: {
                        contains: search,
                        mode: "insensitive"
                    }
                },
                {
                    billingEmail: {
                        contains: search,
                        mode: "insensitive"
                    }
                }
            ]
        });
    }

    // Account managers see only their own and collaborated subscriptions
    if (req.user.role !== "BILLING_ADMIN") {
        subscriptionConditions.push({
            OR: [
                { ownerId: req.user.id },
                {
                    collaborators: {
                        some: { userId: req.user.id }
                    }
                }
            ]
        });
    }

    // Optional owner filter
    if (ownerId) {
        subscriptionConditions.push({ ownerId });
    }

    if (subscriptionConditions.length > 0) {
        conditions.push({
            subscription: {
                is: {
                    AND: subscriptionConditions
                }
            }
        });
    }

    // 7. Add invoice status filter
    if (status) {
        conditions.push({ status });
    }

    // 8. Add overdue filter
    if (overdue === "true") {
        conditions.push(
            { status: "ISSUED" },
            { dueDate: { lt: today } }
        );
    }

    if (overdue === "false") {
        conditions.push({
            NOT: {
                status: "ISSUED",
                dueDate: { lt: today }
            }
        });
    }

    // All filters must match
    const where = {
        AND: conditions
    };

    // 9. Fetch invoices and total count together
    const [invoices, total] = await prisma.$transaction([
        prisma.invoice.findMany({
            where,
            include: {
                subscription: {
                    select: {
                        customerName: true,
                        billingEmail: true,
                        planName: true,
                        ownerId: true
                    }
                }
            },
            orderBy: {
                [sortBy]: sortOrder
            },
            skip: (pageNumber - 1) * limitNumber,
            take: limitNumber
        }),

        prisma.invoice.count({ where })
    ]);

    // 10. Return paginated response
    return res.status(200).json(
        new ApiResponse(
            200,
            {
                invoices,
                total,
                page: pageNumber,
                limit: limitNumber,
                totalPages: Math.ceil(total / limitNumber)
            },
            "Invoices fetched successfully."
        )
    );
});

const updateInvoice = asyncHandler(async (req, res) => {
    const { invoiceId } = req.params;
    const { periodStart, periodEnd, amount, dueDate } = req.body;

    // 1. Find invoice and check access
    const invoice = await getInvoiceForUser(invoiceId, req.user);

    // 2. Paid and void invoices cannot be edited
    if (invoice.status === "PAID" || invoice.status === "VOID") {
        throw new ApiError(
            400,
            "Paid or void invoices cannot be edited."
        );
    }

    // 3. Define editable fields based on invoice status
    const fields = Object.keys(req.body);

    const allowedFields = invoice.status === "DRAFT"
        ? ["periodStart", "periodEnd", "amount", "dueDate"]
        : ["dueDate"];

    if (
        fields.length === 0 ||
        fields.some((field) => !allowedFields.includes(field))
    ) {
        throw new ApiError(
            400,
            "These fields cannot be edited for this invoice."
        );
    }

    // 4. Prepare update data
    const data = {};

    if (periodStart !== undefined) {
        if (!isValidDate(periodStart)) {
            throw new ApiError(400, "Invalid period start date.");
        }

        data.periodStart = toDate(periodStart);
    }

    if (periodEnd !== undefined) {
        if (!isValidDate(periodEnd)) {
            throw new ApiError(400, "Invalid period end date.");
        }

        data.periodEnd = toDate(periodEnd);
    }

    if (dueDate !== undefined) {
        if (!isValidDate(dueDate)) {
            throw new ApiError(400, "Invalid due date.");
        }

        data.dueDate = toDate(dueDate);
    }

    if (amount !== undefined) {
        if (!validateAmount(amount)) {
            throw new ApiError(
                400,
                "Amount must be positive with up to 2 decimal places."
            );
        }

        data.amount = String(amount);
    }

    // 5. Validate final billing period
    const finalStart = data.periodStart || invoice.periodStart;
    const finalEnd = data.periodEnd || invoice.periodEnd;

    if (finalStart > finalEnd) {
        throw new ApiError(
            400,
            "Period start cannot be after period end."
        );
    }

    // 6. Check whether due date actually changed
    const dueDateChanged = data.dueDate &&
        data.dueDate.getTime() !== invoice.dueDate.getTime();

    // 7. Update invoice and create timeline event together

    let updatedInvoice;

    try {
        updatedInvoice = await prisma.$transaction(async (tx) => {
            const result = await tx.invoice.updateMany({
                where: {
                    id: invoiceId,
                    status: invoice.status
                },
                data: {
                    ...data,
                    ...(dueDateChanged && {
                        alertDismissedForDueDate: null
                    })
                }
            });

            if (result.count !== 1) {
                throw new ApiError(
                    409,
                    "Invoice status changed. Please try again."
                );
            }

            const updated = await tx.invoice.findUnique({
                where: { id: invoiceId }
            });

            await tx.invoiceEvent.create({
                data: {
                    invoiceId,
                    type: dueDateChanged
                        ? "DUE_DATE_CHANGED"
                        : "EDITED",
                    actorId: req.user.id,
                    note: dueDateChanged
                        ? "Invoice due date changed."
                        : "Invoice details edited.",
                    data: {
                        changedFields: Object.keys(data)
                    }
                }
            });

            return updated;
        });
    } catch (error) {
        if (error.code === "P2002") {
            throw new ApiError(
                409,
                "An invoice already exists for this billing period."
            );
        }

        throw error;
    }


    return res.status(200).json(
        new ApiResponse(
            200,
            updatedInvoice,
            "Invoice updated successfully."
        )
    );
});

const issueInvoice = asyncHandler(async (req, res) => {
    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(403, "Only billing admins can issue invoices.");
    }

    const invoice = await prisma.invoice.findUnique({
        where: { id: req.params.invoiceId }
    });

    if (!invoice) {
        throw new ApiError(404, "Invoice not found.");
    }

    if (invoice.status !== "DRAFT") {
        throw new ApiError(400, "Only Draft invoices can be issued.");
    }

    const updatedInvoice = await prisma.$transaction(async (tx) => {
        const result = await tx.invoice.updateMany({
            where: { id: invoice.id, status: "DRAFT" },
            data: {
                status: "ISSUED",
                issuedAt: new Date()
            }
        });

        if (result.count !== 1) {
            throw new ApiError(409, "Invoice status changed. Please try again.");
        }

        await tx.invoiceEvent.create({
            data: {
                invoiceId: invoice.id,
                type: "STATUS_CHANGED",
                fromStatus: "DRAFT",
                toStatus: "ISSUED",
                actorId: req.user.id,
                note: "Invoice issued."
            }
        });

        return tx.invoice.findUnique({
            where: { id: invoice.id }
        });
    });

    return res.status(200).json(
        new ApiResponse(200, updatedInvoice, "Invoice issued successfully.")
    );
});

const voidInvoice = asyncHandler(async (req, res) => {
    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(403, "Only billing admins can void invoices.");
    }

    const { reason } = req.body;

    if (!reason || !reason.trim()) {
        throw new ApiError(400, "Void reason is required.");
    }

    const invoice = await prisma.invoice.findUnique({
        where: { id: req.params.invoiceId }
    });

    if (!invoice) {
        throw new ApiError(404, "Invoice not found.");
    }

    if (!["DRAFT", "ISSUED"].includes(invoice.status)) {
        throw new ApiError(400, "Only Draft or Issued invoices can be voided.");
    }

    const updatedInvoice = await prisma.$transaction(async (tx) => {
        const result = await tx.invoice.updateMany({
            where: {
                id: invoice.id,
                status: invoice.status
            },
            data: {
                status: "VOID",
                voidReason: reason.trim(),
                voidedAt: new Date()
            }
        });

        if (result.count !== 1) {
            throw new ApiError(409, "Invoice status changed. Please try again.");
        }

        await tx.invoiceEvent.create({
            data: {
                invoiceId: invoice.id,
                type: "STATUS_CHANGED",
                fromStatus: invoice.status,
                toStatus: "VOID",
                actorId: req.user.id,
                note: reason.trim()
            }
        });

        return tx.invoice.findUnique({
            where: { id: invoice.id }
        });
    });

    return res.status(200).json(
        new ApiResponse(200, updatedInvoice, "Invoice voided successfully.")
    );
});

const createCreditNote = asyncHandler(async (req, res) => {
    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(403, "Only billing admins can create credit notes.");
    }

    const { amount, reason } = req.body;

    if (!validateAmount(amount)) {
        throw new ApiError(400, "Enter a valid positive credit note amount.");
    }

    if (!reason || !reason.trim()) {
        throw new ApiError(400, "Credit note reason is required.");
    }

    const invoice = await prisma.invoice.findUnique({
        where: { id: req.params.invoiceId }
    });

    if (!invoice) {
        throw new ApiError(404, "Invoice not found.");
    }

    if (invoice.status !== "PAID") {
        throw new ApiError(400, "Credit notes can only be created for Paid invoices.");
    }

    const existingCredits = await prisma.creditNote.aggregate({
        where: { invoiceId: invoice.id },
        _sum: { amount: true }
    });

    const totalCredits =
        Number(existingCredits._sum.amount || 0) + Number(amount);

    if (totalCredits > Number(invoice.amount)) {
        throw new ApiError(
            400,
            "Total credit notes cannot exceed the invoice amount."
        );
    }

    const creditNote = await prisma.$transaction(async (tx) => {
        const created = await tx.creditNote.create({
            data: {
                invoiceId: invoice.id,
                amount: String(amount),
                reason: reason.trim(),
                createdById: req.user.id
            }
        });

        await tx.invoiceEvent.create({
            data: {
                invoiceId: invoice.id,
                type: "CREDIT_NOTE",
                actorId: req.user.id,
                note: reason.trim(),
                data: {
                    creditNoteId: created.id,
                    amount: String(amount)
                }
            }
        });

        return created;
    });

    return res.status(201).json(
        new ApiResponse(201, creditNote, "Credit note created successfully.")
    );
});

const addInvoiceNote = asyncHandler(async (req, res) => {
    const { note } = req.body;

    if (!note || !note.trim()) {
        throw new ApiError(400, "Note is required.");
    }

    const invoice = await getInvoiceForUser(
        req.params.invoiceId,
        req.user
    );

    const event = await prisma.invoiceEvent.create({
        data: {
            invoiceId: invoice.id,
            type: "NOTE",
            note: note.trim(),
            actorId: req.user.id
        }
    });

    return res.status(201).json(
        new ApiResponse(201, event, "Invoice note added successfully.")
    );
});

const getInvoiceEvents = asyncHandler(async (req, res) => {
    const { invoiceId } = req.params;

    // 1. Find invoice and check who can access its subscription
    const invoice = await prisma.invoice.findUnique({
        where: {
            id: invoiceId
        },
        select: {
            id: true,
            subscription: {
                select: {
                    ownerId: true,
                    collaborators: {
                        select: {
                            userId: true
                        }
                    }
                }
            }
        }
    });

    if (!invoice) {
        throw new ApiError(404, "Invoice not found");
    }

    // 2. Check user permission
    const isAdmin = req.user.role === "BILLING_ADMIN";

    const isOwner =
        invoice.subscription.ownerId === req.user.id;

    const isCollaborator =
        invoice.subscription.collaborators.some(
            (collaborator) => collaborator.userId === req.user.id
        );

    if (!isAdmin && !isOwner && !isCollaborator) {
        throw new ApiError(403, "You are not allowed to view this invoice");
    }

    // 3. Get invoice events and credit notes
    const [events, creditNotes] = await Promise.all([
        prisma.invoiceEvent.findMany({
            where: {
                invoiceId
            },
            include: {
                actor: {
                    select: {
                        id: true,
                        name: true,
                        email: true
                    }
                }
            }
        }),

        prisma.creditNote.findMany({
            where: {
                invoiceId
            },
            include: {
                createdBy: {
                    select: {
                        id: true,
                        name: true,
                        email: true
                    }
                }
            }
        })
    ]);

    // 4. Convert events into timeline items
    const eventTimeline = events
        .filter((event) => event.type !== "CREDIT_NOTE")
        .map((event) => ({
            id: event.id,
            type: event.type,
            fromStatus: event.fromStatus,
            toStatus: event.toStatus,
            note: event.note,
            data: event.data,
            actor: event.actor,
            createdAt: event.createdAt
        }));

    // 5. Convert credit notes into timeline items
    const creditNoteTimeline = creditNotes.map((creditNote) => ({
        id: creditNote.id,
        type: "CREDIT_NOTE",
        amount: creditNote.amount,
        reason: creditNote.reason,
        actor: creditNote.createdBy,
        createdAt: creditNote.createdAt
    }));

    // 6. Combine both and sort newest first
    const timeline = [
        ...eventTimeline,
        ...creditNoteTimeline
    ].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    // 7. Send response
    return res.status(200).json(
        new ApiResponse(
            200,
            {
                invoiceId,
                timeline
            },
            "Invoice timeline fetched successfully"
        )
    );
});

const getSubscriptionInvoices = asyncHandler(async (req, res) => {
    const subscription = await prisma.subscription.findUnique({
        where: { id: req.params.subscriptionId }
    });

    if (!subscription) {
        throw new ApiError(404, "Subscription not found.");
    }

    const isAdmin = req.user.role === "BILLING_ADMIN";
    const isOwner = subscription.ownerId === req.user.id;

    const collaboration = await prisma.subscriptionCollaborator.findUnique({
        where: {
            subscriptionId_userId: {
                subscriptionId: subscription.id,
                userId: req.user.id
            }
        }
    });

    if (!isAdmin && !isOwner && !collaboration) {
        throw new ApiError(403, "You cannot access this subscription.");
    }

    const invoices = await prisma.invoice.findMany({
        where: { subscriptionId: subscription.id },
        include: { creditNotes: true },
        orderBy: { periodStart: "desc" }
    });

    return res.status(200).json(
        new ApiResponse(200, invoices, "Subscription invoices fetched.")
    );
});

const bulkGenerateInvoices = asyncHandler(async (req, res) => {
    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(403, "Only billing admins can generate invoices in bulk.");
    }

    const { dueDate } = req.body;

    if (!isValidDate(dueDate)) {
        throw new ApiError(400, "A valid dueDate in YYYY-MM-DD format is required.");
    }

    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth();

    const subscriptions = await prisma.subscription.findMany({
        where: { archivedAt: null },
        include: { owner: true }
    });

    const report = {
        generated: [],
        skipped: [],
        failed: []
    };

    for (const subscription of subscriptions) {
        const periodStart = subscription.billingCycle === "MONTHLY"
            ? new Date(Date.UTC(year, month, 1))
            : new Date(Date.UTC(year, 0, 1));

        const periodEnd = subscription.billingCycle === "MONTHLY"
            ? new Date(Date.UTC(year, month + 1, 0))
            : new Date(Date.UTC(year, 11, 31));

        try {
            const existing = await prisma.invoice.findFirst({
                where: {
                    subscriptionId: subscription.id,
                    periodStart,
                    status: { not: "VOID" }
                }
            });

            if (existing) {
                report.skipped.push({
                    subscriptionId: subscription.id,
                    reason: "Invoice already exists for this period."
                });
                continue;
            }

            const invoice = await prisma.$transaction(async (tx) => {
                const created = await tx.invoice.create({
                    data: {
                        subscriptionId: subscription.id,
                        periodStart,
                        periodEnd,
                        amount: subscription.price,
                        dueDate: toDate(dueDate),
                        status: "DRAFT",
                        createdById: req.user.id
                    }
                });

                await tx.invoiceEvent.create({
                    data: {
                        invoiceId: created.id,
                        type: "CREATED",
                        actorId: req.user.id,
                        note: "Invoice generated through bulk generation."
                    }
                });

                return created;
            });

            report.generated.push({
                subscriptionId: subscription.id,
                invoiceId: invoice.id
            });
        } catch (error) {
            if (error.code === "P2002") {
                report.skipped.push({
                    subscriptionId: subscription.id,
                    reason: "Invoice already exists for this period."
                });
            } else {
                report.failed.push({
                    subscriptionId: subscription.id,
                    reason: error.message
                });
            }
        }
    }

    return res.status(200).json(
        new ApiResponse(200, report, "Bulk invoice generation completed.")
    );
});

const exportReceivables = asyncHandler(async (req, res) => {
    const where = {
        status: "ISSUED",
        ...(req.user.role !== "BILLING_ADMIN" && {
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
        })
    };

    const invoices = await prisma.invoice.findMany({
        where,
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

    const escapeCSV = (value) =>
        `"${String(value ?? "").replace(/"/g, '""')}"`;

    const rows = [
        ["Invoice ID", "Customer", "Billing Email", "Plan", "Amount", "Due Date", "Status"],
        ...invoices.map((invoice) => [
            invoice.id,
            invoice.subscription.customerName,
            invoice.subscription.billingEmail,
            invoice.subscription.planName,
            invoice.amount.toString(),
            invoice.dueDate.toISOString().slice(0, 10),
            invoice.status
        ])
    ];

    const csv = rows.map((row) =>
        row.map(escapeCSV).join(",")
    ).join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="receivables.csv"');

    return res.status(200).send(csv);
});

const payInvoice = asyncHandler(async (req, res) => {
    // Only Billing Admin can mark invoices as Paid
    if (req.user.role !== "BILLING_ADMIN") {
        throw new ApiError(403, "Only billing admins can mark invoices as paid.");
    }

    const { invoiceId } = req.params;

    // Find invoice
    const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId }
    });

    if (!invoice) {
        throw new ApiError(404, "Invoice not found.");
    }

    // Only Issued invoices can be Paid
    if (invoice.status !== "ISSUED") {
        throw new ApiError(400, "Only Issued invoices can be marked as Paid.");
    }

    // Update invoice and create timeline event together
    const updatedInvoice = await prisma.$transaction(async (tx) => {
        const result = await tx.invoice.updateMany({
            where: {
                id: invoiceId,
                status: "ISSUED"
            },
            data: {
                status: "PAID",
                paidAt: new Date()
            }
        });

        if (result.count !== 1) {
            throw new ApiError(409, "Invoice status changed. Please try again.");
        }

        await tx.invoiceEvent.create({
            data: {
                invoiceId,
                type: "STATUS_CHANGED",
                fromStatus: "ISSUED",
                toStatus: "PAID",
                actorId: req.user.id,
                note: "Invoice marked as paid."
            }
        });

        return tx.invoice.findUnique({
            where: { id: invoiceId }
        });
    });

    return res.status(200).json(
        new ApiResponse(200, updatedInvoice, "Invoice marked as Paid.")
    );
});


export {
    createInvoice,
    getInvoices,
    updateInvoice,
    issueInvoice,
    payInvoice,
    voidInvoice,
    createCreditNote,
    addInvoiceNote,
    getInvoiceEvents,
    getSubscriptionInvoices,
    bulkGenerateInvoices,
    exportReceivables
};
