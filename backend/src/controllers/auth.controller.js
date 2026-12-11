import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import prisma from "../db/prisma.js";
import bcrypt from "bcryptjs";
import { generateToken } from "../utils/generateToken.js";

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax"
};


const registerUser = asyncHandler(async (req, res) => {
    // Get user details
    const { name, email, password } = req.body;

    // Validate fields
    if (
        [name, email, password].some(
            (field) => !field || field.trim() === ""
        )
    ) {
        throw new ApiError(400, "All fields are required.");
    }

    // Check if user already exists
    const existedUser = await prisma.user.findUnique({
        where: {
            email: email.trim().toLowerCase()
        }
    });

    if (existedUser) {
        throw new ApiError(409, "User with this email already exists.");
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create user in PostgreSQL
    const user = await prisma.user.create({
        data: {
            name: name.trim(),
            email: email.trim().toLowerCase(),
            passwordHash,
            role: "ACCOUNT_MANAGER"
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            createdAt: true
        }
    });

    // Generate JWT token
    const token = generateToken(user.id);

    // Return response
    return res
        .status(200)
        .cookie("accessToken", token, cookieOptions)
        .json(
            new ApiResponse(
                200,
                { user },
                "User logged in successfully."
            )
        );
});


const loginUser = asyncHandler(async (req, res) => {
    // Get login details
    const { email, password } = req.body;

    // Validate fields
    if (!email || !password) {
        throw new ApiError(400, "Email and password are required.");
    }

    // Find user
    const user = await prisma.user.findUnique({
        where: {
            email: email.trim().toLowerCase()
        }
    });

    if (!user) {
        throw new ApiError(401, "Invalid email or password.");
    }

    // Check password
    const isPasswordValid = await bcrypt.compare(
        password,
        user.passwordHash
    );

    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid email or password.");
    }

    // Generate JWT token
    const token = generateToken(user.id);

    // Remove passwordHash from response
    const loggedInUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
    };

    // Return response
    return res
        .status(200)
        .cookie("accessToken", token, cookieOptions)
        .json(
            new ApiResponse(
                200,
                { user: loggedInUser },
                "User logged in successfully."
            )
        );
});


const getCurrentUser = asyncHandler(async (req, res) => {
    return res.status(200).json(
        new ApiResponse(
            200,
            { user: req.user },
            "Current user fetched successfully."
        )
    );
});

const logoutUser = asyncHandler(async (req, res) => {
    return res
        .status(200)
        .clearCookie("accessToken", cookieOptions)
        .json(
            new ApiResponse(
                200,
                {},
                "Logged out successfully."
            )
        );
});


export { registerUser, loginUser, logoutUser,getCurrentUser};
