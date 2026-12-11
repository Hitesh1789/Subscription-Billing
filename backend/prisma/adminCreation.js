import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const createAdmin = async () => {
    try {
        const email = "ram@example.com";
        const password = "Ram@123";

        const existingAdmin = await prisma.user.findUnique({
            where: { email }
        });

        if (existingAdmin) {
            console.log("Admin already exists.");
            return;
        }

        const passwordHash = await bcrypt.hash(password, 10);

        await prisma.user.create({
            data: {
                name: "Billing Admin",
                email,
                passwordHash,
                role: "BILLING_ADMIN"
            }
        });

        console.log("Admin created successfully.");
    } catch (error) {
        console.error("Admin creation failed:", error);
    } finally {
        await prisma.$disconnect();
    }
};

createAdmin();