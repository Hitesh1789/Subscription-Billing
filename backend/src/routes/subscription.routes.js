import { Router } from "express";
import {
    createSubscription,
    getSubscriptions
} from "../controllers/subscription.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verifyJWT);

router.route("/")
    .post(createSubscription)
    .get(getSubscriptions);

export default router;