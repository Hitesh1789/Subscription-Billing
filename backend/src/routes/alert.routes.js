
import { Router } from "express";

import {
    getOverdueAlerts,
    dismissOverdueAlert
} from "../controllers/alert.controller.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";
import { authorizeRoles } from "../middlewares/role.middleware.js";

const router = Router();

router.use(verifyJWT);

router.route("/")
    .get(getOverdueAlerts);

router.route("/:invoiceId/dismiss")
    .patch(
        authorizeRoles("BILLING_ADMIN"),
        dismissOverdueAlert
    );

export default router;