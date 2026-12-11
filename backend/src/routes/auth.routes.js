import { Router } from "express";
import {
    registerUser,
    loginUser,logoutUser,
    getCurrentUser
} from "../controllers/auth.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
const router = Router();

router.route("/register").post(registerUser);
router.route("/login").post(loginUser); 
router.get("/me", verifyJWT, getCurrentUser);
router.post("/logout", logoutUser);
export default router;
