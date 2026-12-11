import { Router } from "express";
import {
    createSubscription,
    getSubscriptions,
    updateSubscription,
    archiveSubscription,
    restoreSubscription,
    addCollaborator,
    removeCollaborator
} from "../controllers/subscription.controller.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";
import { authorizeRoles } from "../middlewares/role.middleware.js";

const router = Router();

// All routes require login
router.use(verifyJWT);

// Subscription routes
router.route("/").post(createSubscription).get(getSubscriptions);

router.route("/:subscriptionId").patch(updateSubscription);

// Admin-only routes
router.route("/:subscriptionId/archive").patch(authorizeRoles("BILLING_ADMIN"), archiveSubscription);

router.route("/:subscriptionId/restore").patch(authorizeRoles("BILLING_ADMIN"), restoreSubscription);

router.route("/:subscriptionId/collaborators").post(authorizeRoles("BILLING_ADMIN"), addCollaborator);

router.route("/:subscriptionId/collaborators/:userId").delete(authorizeRoles("BILLING_ADMIN"), removeCollaborator);

export default router;