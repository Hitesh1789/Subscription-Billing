import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";

process.env.JWT_SECRET = "auth-subscription-test-secret";

const admin = {
  id: "route-test-admin",
  name: "Test Admin",
  email: "route-admin@example.test",
  role: "BILLING_ADMIN",
};

const manager = {
  id: "route-test-manager",
  name: "Test Manager",
  email: "route-manager@example.test",
  role: "ACCOUNT_MANAGER",
};

const otherManager = {
  id: "route-test-other-manager",
  name: "Other Manager",
  email: "other-manager@example.test",
  role: "ACCOUNT_MANAGER",
};

const users = new Map([
  [admin.id, admin],
  [manager.id, manager],
  [otherManager.id, otherManager],
]);

const subscription = {
  id: "route-test-subscription",
  ownerId: manager.id,
  customerName: "Example Customer",
  billingEmail: "billing@example.test",
  planName: "Basic",
  billingCycle: "MONTHLY",
  price: "99.99",
  startDate: new Date("2026-01-01T00:00:00.000Z"),
  archivedAt: null,
};

const prisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
  subscription: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  subscriptionCollaborator: {
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
};

jest.unstable_mockModule("../src/db/prisma.js", () => ({
  default: prisma,
}));

const { default: app } = await import("../src/app.js");
const passwordHash = await bcrypt.hash("valid-password", 4);

const tokenFor = (user) =>
  jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "1h" });

const api = (user, method, path) =>
  request(app)[method](path).set("Cookie", `accessToken=${tokenFor(user)}`);

const resetModelMocks = (model) => {
  Object.values(model).forEach((mock) => mock.mockReset());
};

describe("GET /api/v1/health", () => {
  it("reports that the API is running", async () => {
    const response = await request(app).get("/api/v1/health").expect(200);

    expect(response.body).toEqual({
      success: true,
      message: "Subscription Billing API is running",
    });
  });
});

beforeEach(() => {
  Object.values(prisma).forEach(resetModelMocks);

  prisma.user.findUnique.mockImplementation(async ({ where }) => {
    if (where.id) {
      return users.get(where.id) ?? null;
    }

    return [...users.values()].find((user) => user.email === where.email) ?? null;
  });
  prisma.user.create.mockResolvedValue({
    id: "new-route-test-manager",
    name: "New Manager",
    email: "new-manager@example.test",
    role: "ACCOUNT_MANAGER",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  });
  prisma.subscription.findUnique.mockResolvedValue(subscription);
  prisma.subscription.findMany.mockResolvedValue([subscription]);
  prisma.subscription.create.mockResolvedValue(subscription);
  prisma.subscription.update.mockResolvedValue(subscription);
  prisma.subscriptionCollaborator.findUnique.mockResolvedValue(null);
  prisma.subscriptionCollaborator.create.mockResolvedValue({
    subscriptionId: subscription.id,
    userId: otherManager.id,
    addedById: admin.id,
  });
  prisma.subscriptionCollaborator.delete.mockResolvedValue({});
});

describe("Authentication routes", () => {
  it("registers an account manager and returns an access-token cookie", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: " New Manager ",
        email: " NEW-MANAGER@example.test ",
        password: "valid-password",
      })
      .expect(200);

    expect(response.body.data.user.role).toBe("ACCOUNT_MANAGER");
    expect(response.headers["set-cookie"][0]).toContain("accessToken=");
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "new-manager@example.test",
          role: "ACCOUNT_MANAGER",
        }),
      })
    );
  });

  it.each([
    [{ email: "incomplete@example.test", password: "secret" }],
    [{ name: "Manager", email: " ", password: "secret" }],
  ])("rejects incomplete registration with 400", async (body) => {
    await request(app).post("/api/v1/auth/register").send(body).expect(400);
  });

  it("rejects registration with an existing email", async () => {
    await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Existing Manager",
        email: manager.email,
        password: "valid-password",
      })
      .expect(409);
  });

  it("logs in with valid credentials and returns an access-token cookie", async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...manager,
      passwordHash,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const response = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: manager.email, password: "valid-password" })
      .expect(200);

    expect(response.body.data.user).not.toHaveProperty("passwordHash");
    expect(response.headers["set-cookie"][0]).toContain("accessToken=");
  });

  it("rejects incorrect credentials with 401", async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...manager,
      passwordHash,
    });

    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: manager.email, password: "wrong-password" })
      .expect(401);
  });

  it("rejects missing login fields with 400", async () => {
    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: manager.email })
      .expect(400);
  });
});

describe("Subscription routes", () => {
  const validSubscription = {
    customerName: "Example Customer",
    billingEmail: "billing@example.test",
    planName: "Basic",
    billingCycle: "MONTHLY",
    price: "99.99",
    startDate: "2026-01-01",
  };

  it("lets an account manager create a subscription for themselves", async () => {
    await api(manager, "post", "/api/v1/subscriptions")
      .send({ ...validSubscription, ownerId: otherManager.id })
      .expect(201);

    expect(prisma.subscription.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        ownerId: manager.id,
        billingEmail: validSubscription.billingEmail,
      }),
    });
  });

  it("lets an admin create a subscription for an account manager", async () => {
    await api(admin, "post", "/api/v1/subscriptions")
      .send({ ...validSubscription, ownerId: manager.id })
      .expect(201);

    expect(prisma.subscription.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ ownerId: manager.id }),
    });
  });

  it.each([
    [{ ...validSubscription, billingCycle: "WEEKLY" }],
    [{ ...validSubscription, price: "0" }],
    [{ ...validSubscription, price: "1.999" }],
    [{ ...validSubscription, startDate: "not-a-date" }],
    [{ ...validSubscription, customerName: undefined }],
  ])("rejects invalid subscription input with 400", async (body) => {
    await api(manager, "post", "/api/v1/subscriptions").send(body).expect(400);
  });

  it("requires an admin to supply an owner", async () => {
    await api(admin, "post", "/api/v1/subscriptions")
      .send(validSubscription)
      .expect(400);
  });

  it("rejects an owner who is not an account manager", async () => {
    prisma.user.findUnique.mockImplementation(async ({ where }) =>
      where.id === admin.id ? admin : null
    );

    await api(admin, "post", "/api/v1/subscriptions")
      .send({ ...validSubscription, ownerId: admin.id })
      .expect(400);
  });

  it("lists only owned or collaborated subscriptions for an account manager", async () => {
    await api(manager, "get", "/api/v1/subscriptions").expect(200);

    expect(prisma.subscription.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          archivedAt: null,
          OR: [
            { ownerId: manager.id },
            { collaborators: { some: { userId: manager.id } } },
          ],
        },
      })
    );
  });

  it("lets admins list all subscriptions including archived ones", async () => {
    await api(admin, "get", "/api/v1/subscriptions?includeArchived=true")
      .expect(200);

    expect(prisma.subscription.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} })
    );
  });

  it("lets an owner update a subscription", async () => {
    await api(manager, "patch", `/api/v1/subscriptions/${subscription.id}`)
      .send({ planName: "Updated Plan" })
      .expect(200);

    expect(prisma.subscription.update).toHaveBeenCalledWith({
      where: { id: subscription.id },
      data: { planName: "Updated Plan" },
    });
  });

  it("rejects empty or invalid subscription updates with 400", async () => {
    await api(manager, "patch", `/api/v1/subscriptions/${subscription.id}`)
      .send({})
      .expect(400);

    await api(manager, "patch", `/api/v1/subscriptions/${subscription.id}`)
      .send({ billingCycle: "WEEKLY" })
      .expect(400);
  });

  it("denies an unrelated account manager from editing", async () => {
    await api(otherManager, "patch", `/api/v1/subscriptions/${subscription.id}`)
      .send({ planName: "Not allowed" })
      .expect(403);
  });

  it("returns 404 when updating an unknown subscription", async () => {
    prisma.subscription.findUnique.mockResolvedValue(null);

    await api(manager, "patch", "/api/v1/subscriptions/missing")
      .send({ planName: "Updated Plan" })
      .expect(404);
  });

  it("allows an admin to archive an active subscription", async () => {
    await api(admin, "patch", `/api/v1/subscriptions/${subscription.id}/archive`)
      .expect(200);
  });

  it("denies account managers from archiving", async () => {
    await api(manager, "patch", `/api/v1/subscriptions/${subscription.id}/archive`)
      .expect(403);
  });

  it("rejects archiving a subscription that is already archived", async () => {
    prisma.subscription.findUnique.mockResolvedValue({
      ...subscription,
      archivedAt: new Date(),
    });

    await api(admin, "patch", `/api/v1/subscriptions/${subscription.id}/archive`)
      .expect(400);
  });

  it("allows an admin to restore an archived subscription", async () => {
    prisma.subscription.findUnique.mockResolvedValue({
      ...subscription,
      archivedAt: new Date(),
    });

    await api(admin, "patch", `/api/v1/subscriptions/${subscription.id}/restore`)
      .expect(200);
  });

  it("denies account managers from restoring subscriptions", async () => {
    await api(manager, "patch", `/api/v1/subscriptions/${subscription.id}/restore`)
      .expect(403);
  });

  it("rejects restoring a subscription that is not archived", async () => {
    await api(admin, "patch", `/api/v1/subscriptions/${subscription.id}/restore`)
      .expect(400);
  });

  it("allows an admin to add an account-manager collaborator", async () => {
    await api(admin, "post", `/api/v1/subscriptions/${subscription.id}/collaborators`)
      .send({ userId: otherManager.id })
      .expect(201);

    expect(prisma.subscriptionCollaborator.create).toHaveBeenCalled();
  });

  it("denies account managers from adding collaborators", async () => {
    await api(manager, "post", `/api/v1/subscriptions/${subscription.id}/collaborators`)
      .send({ userId: otherManager.id })
      .expect(403);
  });

  it("rejects adding the owner as a collaborator", async () => {
    await api(admin, "post", `/api/v1/subscriptions/${subscription.id}/collaborators`)
      .send({ userId: manager.id })
      .expect(400);
  });

  it("rejects an existing collaborator with 409", async () => {
    prisma.subscriptionCollaborator.findUnique.mockResolvedValue({
      subscriptionId: subscription.id,
      userId: otherManager.id,
    });

    await api(admin, "post", `/api/v1/subscriptions/${subscription.id}/collaborators`)
      .send({ userId: otherManager.id })
      .expect(409);
  });

  it("allows an admin to remove a collaborator", async () => {
    prisma.subscriptionCollaborator.findUnique.mockResolvedValue({
      subscriptionId: subscription.id,
      userId: otherManager.id,
    });

    await api(admin, "delete", `/api/v1/subscriptions/${subscription.id}/collaborators/${otherManager.id}`)
      .expect(200);

    expect(prisma.subscriptionCollaborator.delete).toHaveBeenCalled();
  });

  it("denies account managers from removing collaborators", async () => {
    await api(manager, "delete", `/api/v1/subscriptions/${subscription.id}/collaborators/${otherManager.id}`)
      .expect(403);
  });

  it("returns 404 when the collaborator does not exist", async () => {
    await api(admin, "delete", `/api/v1/subscriptions/${subscription.id}/collaborators/${otherManager.id}`)
      .expect(404);
  });
});
