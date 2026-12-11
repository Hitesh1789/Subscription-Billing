import { Router } from "express";
import {
    createSubscription, getSubscriptions, updateSubscription,
    archiveSubscription,restoreSubscription,
    addCollaborator,removeCollaborator
} from "../controllers/subscription.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verifyJWT);

router.route("/").post(createSubscription).get(getSubscriptions);

router.route("/:subscriptionId").patch(updateSubscription);

router.route("/:subscriptionId/archive").patch(archiveSubscription);

router.route("/:subscriptionId/restore").patch(restoreSubscription);

router.route("/:subscriptionId/collaborators").post(addCollaborator);

router.route("/:subscriptionId/collaborators/:userId").delete(removeCollaborator);
export default router;