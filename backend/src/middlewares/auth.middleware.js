import jwt from "jsonwebtoken";
import prisma from "../db/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const verifyJWT = asyncHandler(async (req, res, next) => {
    // Get JWT from browser cookie
    const token = req.cookies?.accessToken;

    if (!token) {
        throw new ApiError(401, "Please login first.");
    }

    let decodedToken;

    try {
        decodedToken = jwt.verify(token, process.env.JWT_SECRET);
    } 
    catch (error) {
        throw new ApiError(401, "Invalid or expired access token.");
    }

    // Check whether the user still exists
    const user = await prisma.user.findUnique({
        where: {
            id: decodedToken.id
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true
        }
    });

    if (!user) {
        throw new ApiError(401, "User not found. Please login again.");
    }

    // Make logged-in user available to the controller
    req.user = user;

    next();
});

export { verifyJWT };