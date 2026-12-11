
import { Router } from "express";

import {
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
} from "../controllers/invoice.controller.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";
import { authorizeRoles } from "../middlewares/role.middleware.js";

const router = Router();

// All invoice routes require authentication
router.use(verifyJWT);

// Bulk generation - Admin only
router.route("/bulk-generate").post(authorizeRoles("BILLING_ADMIN"), bulkGenerateInvoices);

// Receivables export - Admin and Account Manager
router.route("/receivables/export").get(exportReceivables);

// Get invoices of a subscription
router.route("/subscription/:subscriptionId").get(getSubscriptionInvoices);

// Create and list invoices
router.route("/").post(createInvoice).get(getInvoices);

// Update invoice - controller checks ownership and status
router.route("/:invoiceId").patch(updateInvoice);

// Admin-only invoice lifecycle operations
router.route("/:invoiceId/issue").patch(authorizeRoles("BILLING_ADMIN"), issueInvoice);

router.route("/:invoiceId/pay").patch(authorizeRoles("BILLING_ADMIN"), payInvoice);

router.route("/:invoiceId/void").patch(authorizeRoles("BILLING_ADMIN"), voidInvoice);

// Credit notes - Admin only
router.route("/:invoiceId/credit-notes").post(authorizeRoles("BILLING_ADMIN"), createCreditNote);

// Notes and timeline - controller checks resource access
router.route("/:invoiceId/notes").post(addInvoiceNote);
router.route("/:invoiceId/events").get(getInvoiceEvents);

export default router;
