import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";

process.env.JWT_SECRET = "invoice-api-test-secret";

const admin = {
  id: "admin-test-user",
  name: "Test Admin",
  email: "admin@example.test",
  role: "BILLING_ADMIN",
};

const owner = {
  id: "owner-test-user",
  name: "Test Owner",
  email: "owner@example.test",
  role: "ACCOUNT_MANAGER",
};

const otherManager = {
  id: "other-test-user",
  name: "Other Manager",
  email: "other@example.test",
  role: "ACCOUNT_MANAGER",
};

const users = new Map([
  [admin.id, admin],
  [owner.id, owner],
  [otherManager.id, otherManager],
]);

const subscription = {
  id: "test-subscription",
  ownerId: owner.id,
  customerName: "Example Customer",
  billingEmail: "billing@example.test",
  planName: "Basic",
  billingCycle: "MONTHLY",
  price: "125.00",
  archivedAt: null,
  collaborators: [],
};

const makeInvoice = (status = "DRAFT") => ({
  id: "test-invoice",
  subscriptionId: subscription.id,
  subscription,
  periodStart: new Date("2026-01-01T00:00:00.000Z"),
  periodEnd: new Date("2026-01-31T00:00:00.000Z"),
  amount: "125.00",
  dueDate: new Date("2026-02-15T00:00:00.000Z"),
  status,
  createdById: owner.id,
});

const prisma = {
  user: {
    findUnique: jest.fn(),
  },
  subscription: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
  },
  subscriptionCollaborator: {
    findUnique: jest.fn(),
  },
  invoice: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
  },
  invoiceEvent: {
    create: jest.fn(),
    findMany: jest.fn(),
  },
  creditNote: {
    aggregate: jest.fn(),
    create: jest.fn(),
    findMany: jest.fn(),
  },
  $transaction: jest.fn(),
};

jest.unstable_mockModule("../src/db/prisma.js", () => ({
  default: prisma,
}));

const { default: app } = await import("../src/app.js");

const tokenFor = (user) =>
  jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "1h" });

const api = (user, method, path) =>
  request(app)[method](path).set("Cookie", `accessToken=${tokenFor(user)}`);

const resetModelMocks = (model) => {
  Object.values(model).forEach((mock) => mock.mockReset());
};

beforeEach(() => {
  Object.values(prisma).forEach((model) => {
    if (typeof model === "function") {
      model.mockReset();
    } else {
      resetModelMocks(model);
    }
  });

  prisma.user.findUnique.mockImplementation(async ({ where }) =>
    users.get(where.id) ?? null
  );
  prisma.subscription.findUnique.mockResolvedValue(subscription);
  prisma.subscription.findMany.mockResolvedValue([subscription]);
  prisma.subscriptionCollaborator.findUnique.mockResolvedValue(null);
  prisma.invoice.findUnique.mockResolvedValue(makeInvoice());
  prisma.invoice.findFirst.mockResolvedValue(null);
  prisma.invoice.findMany.mockResolvedValue([]);
  prisma.invoice.count.mockResolvedValue(0);
  prisma.invoice.create.mockResolvedValue(makeInvoice());
  prisma.invoice.updateMany.mockResolvedValue({ count: 1 });
  prisma.invoiceEvent.create.mockResolvedValue({ id: "test-event" });
  prisma.invoiceEvent.findMany.mockResolvedValue([]);
  prisma.creditNote.create.mockResolvedValue({ id: "test-credit-note" });
  prisma.creditNote.aggregate.mockResolvedValue({ _sum: { amount: null } });
  prisma.creditNote.findMany.mockResolvedValue([]);
  prisma.$transaction.mockImplementation(async (operation) =>
    Array.isArray(operation)
      ? Promise.all(operation)
      : operation(prisma)
  );
});

describe("POST /api/v1/invoices", () => {
  const validInvoice = {
    subscriptionId: subscription.id,
    periodStart: "2026-01-01",
    periodEnd: "2026-01-31",
    amount: "125.00",
    dueDate: "2026-02-15",
  };

  it("creates a Draft invoice and a Created timeline event for its owner", async () => {
    const response = await api(owner, "post", "/api/v1/invoices")
      .send(validInvoice)
      .expect(201);

    expect(response.body.data.status).toBe("DRAFT");
    expect(prisma.invoice.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          subscriptionId: subscription.id,
          amount: "125.00",
          status: "DRAFT",
          createdById: owner.id,
        }),
      })
    );
    expect(prisma.invoiceEvent.create).toHaveBeenCalled();
  });

  it.each([
    [{ ...validInvoice, periodStart: "2026-02-30" }],
    [{ ...validInvoice, periodStart: "2026-02-01", periodEnd: "2026-01-31" }],
    [{ ...validInvoice, amount: "0" }],
    [{ ...validInvoice, amount: "12.345" }],
    [{ ...validInvoice, amount: "12345678901" }],
    [{ ...validInvoice, dueDate: "15/02/2026" }],
  ])("rejects invalid invoice input with 400", async (body) => {
    await api(owner, "post", "/api/v1/invoices").send(body).expect(400);
    expect(prisma.invoice.create).not.toHaveBeenCalled();
  });

  it("rejects missing required fields with 400", async () => {
    await api(owner, "post", "/api/v1/invoices")
      .send({ subscriptionId: subscription.id })
      .expect(400);
  });

  it("returns 404 for an unknown subscription", async () => {
    prisma.subscription.findUnique.mockResolvedValue(null);

    await api(owner, "post", "/api/v1/invoices").send(validInvoice).expect(404);
  });

  it("denies an account manager who cannot access the subscription", async () => {
    await api(otherManager, "post", "/api/v1/invoices")
      .send(validInvoice)
      .expect(403);
  });

  it("rejects another non-VOID invoice for the same period with 409", async () => {
    prisma.invoice.findFirst.mockResolvedValue(makeInvoice("ISSUED"));

    await api(owner, "post", "/api/v1/invoices").send(validInvoice).expect(409);
  });
});

describe("GET /api/v1/invoices", () => {
  it("lists invoices with pagination and filters", async () => {
    prisma.invoice.findMany.mockResolvedValue([makeInvoice()]);
    prisma.invoice.count.mockResolvedValue(1);

    const response = await api(owner, "get", "/api/v1/invoices")
      .query({
        search: "Example",
        status: "DRAFT",
        overdue: "false",
        sortBy: "dueDate",
        sortOrder: "asc",
        page: "1",
        limit: "10",
      })
      .expect(200);

    expect(response.body.data).toMatchObject({
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
    expect(prisma.invoice.findMany).toHaveBeenCalled();
  });

  it("limits account-manager listings to owned or collaborated subscriptions", async () => {
    await api(owner, "get", "/api/v1/invoices").expect(200);

    const where = prisma.invoice.findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain(owner.id);
  });

  it.each([
    ["status", "UNKNOWN"],
    ["sortBy", "createdAt"],
    ["sortOrder", "sideways"],
    ["overdue", "sometimes"],
    ["page", "0"],
    ["limit", "101"],
  ])("rejects invalid query %s=%s with 400", async (name, value) => {
    await api(owner, "get", "/api/v1/invoices")
      .query({ [name]: value })
      .expect(400);
  });
});

describe("PATCH /api/v1/invoices/:invoiceId", () => {
  it("allows an owner to edit Draft invoice details", async () => {
    const response = await api(owner, "patch", "/api/v1/invoices/test-invoice")
      .send({ amount: "150.00" })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(prisma.invoice.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ amount: "150.00" }),
      })
    );
    expect(prisma.invoiceEvent.create).toHaveBeenCalled();
  });

  it("allows an Issued invoice due-date change only", async () => {
    prisma.invoice.findUnique.mockResolvedValue(makeInvoice("ISSUED"));

    await api(owner, "patch", "/api/v1/invoices/test-invoice")
      .send({ dueDate: "2026-03-01" })
      .expect(200);
  });

  it.each([
    [{ amount: "-1" }],
    [{ amount: "1.234" }],
    [{ dueDate: "2026-02-30" }],
    [{ periodStart: "2026-02-01", periodEnd: "2026-01-01" }],
    [{ status: "PAID" }],
  ])("rejects invalid or non-editable Draft fields with 400", async (body) => {
    await api(owner, "patch", "/api/v1/invoices/test-invoice")
      .send(body)
      .expect(400);
  });

  it.each(["PAID", "VOID"])("does not allow editing a %s invoice", async (status) => {
    prisma.invoice.findUnique.mockResolvedValue(makeInvoice(status));

    await api(owner, "patch", "/api/v1/invoices/test-invoice")
      .send({ dueDate: "2026-03-01" })
      .expect(400);
  });

  it("does not allow an Issued invoice amount change", async () => {
    prisma.invoice.findUnique.mockResolvedValue(makeInvoice("ISSUED"));

    await api(owner, "patch", "/api/v1/invoices/test-invoice")
      .send({ amount: "150.00" })
      .expect(400);
  });

  it("denies an unrelated account manager", async () => {
    await api(otherManager, "patch", "/api/v1/invoices/test-invoice")
      .send({ amount: "150.00" })
      .expect(403);
  });
});

describe("PATCH /api/v1/invoices/:invoiceId/issue", () => {
  it("allows an admin to issue a Draft invoice", async () => {
    await api(admin, "patch", "/api/v1/invoices/test-invoice/issue").expect(200);

    expect(prisma.invoice.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "ISSUED" }),
      })
    );
  });

  it("denies account managers", async () => {
    await api(owner, "patch", "/api/v1/invoices/test-invoice/issue").expect(403);
  });

  it("rejects issuing a non-Draft invoice", async () => {
    prisma.invoice.findUnique.mockResolvedValue(makeInvoice("ISSUED"));

    await api(admin, "patch", "/api/v1/invoices/test-invoice/issue").expect(400);
  });
});

describe("PATCH /api/v1/invoices/:invoiceId/pay", () => {
  it("allows an admin to mark an Issued invoice Paid", async () => {
    prisma.invoice.findUnique.mockResolvedValue(makeInvoice("ISSUED"));

    await api(admin, "patch", "/api/v1/invoices/test-invoice/pay").expect(200);

    expect(prisma.invoice.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "PAID" }),
      })
    );
  });

  it("denies account managers", async () => {
    await api(owner, "patch", "/api/v1/invoices/test-invoice/pay").expect(403);
  });

  it("rejects paying a Draft invoice", async () => {
    await api(admin, "patch", "/api/v1/invoices/test-invoice/pay").expect(400);
  });
});

describe("PATCH /api/v1/invoices/:invoiceId/void", () => {
  it("allows an admin to void a Draft invoice with a reason", async () => {
    await api(admin, "patch", "/api/v1/invoices/test-invoice/void")
      .send({ reason: "Created in error" })
      .expect(200);

    expect(prisma.invoice.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "VOID",
          voidReason: "Created in error",
        }),
      })
    );
  });

  it("requires a non-blank reason", async () => {
    await api(admin, "patch", "/api/v1/invoices/test-invoice/void")
      .send({ reason: " " })
      .expect(400);
  });

  it("denies account managers", async () => {
    await api(owner, "patch", "/api/v1/invoices/test-invoice/void")
      .send({ reason: "Test" })
      .expect(403);
  });

  it("does not allow voiding a Paid invoice", async () => {
    prisma.invoice.findUnique.mockResolvedValue(makeInvoice("PAID"));

    await api(admin, "patch", "/api/v1/invoices/test-invoice/void")
      .send({ reason: "Test" })
      .expect(400);
  });
});

describe("POST /api/v1/invoices/:invoiceId/credit-notes", () => {
  it("allows an admin to add a credit note to a Paid invoice", async () => {
    prisma.invoice.findUnique.mockResolvedValue(makeInvoice("PAID"));

    await api(admin, "post", "/api/v1/invoices/test-invoice/credit-notes")
      .send({ amount: "25.00", reason: "Service adjustment" })
      .expect(201);

    expect(prisma.creditNote.create).toHaveBeenCalled();
    expect(prisma.invoiceEvent.create).toHaveBeenCalled();
  });

  it("denies account managers", async () => {
    await api(owner, "post", "/api/v1/invoices/test-invoice/credit-notes")
      .send({ amount: "25.00", reason: "Service adjustment" })
      .expect(403);
  });

  it.each([
    [{ amount: "0", reason: "Correction" }],
    [{ amount: "1.234", reason: "Correction" }],
    [{ amount: "25.00", reason: " " }],
  ])("rejects invalid credit-note input", async (body) => {
    await api(admin, "post", "/api/v1/invoices/test-invoice/credit-notes")
      .send(body)
      .expect(400);
  });

  it("rejects credit notes for invoices that are not Paid", async () => {
    prisma.invoice.findUnique.mockResolvedValue(makeInvoice("ISSUED"));

    await api(admin, "post", "/api/v1/invoices/test-invoice/credit-notes")
      .send({ amount: "25.00", reason: "Correction" })
      .expect(400);
  });
});

describe("POST /api/v1/invoices/:invoiceId/notes", () => {
  it("allows the subscription owner to add a note", async () => {
    await api(owner, "post", "/api/v1/invoices/test-invoice/notes")
      .send({ note: "Customer contacted support" })
      .expect(201);

    expect(prisma.invoiceEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: "NOTE",
          actorId: owner.id,
        }),
      })
    );
  });

  it("rejects a blank note", async () => {
    await api(owner, "post", "/api/v1/invoices/test-invoice/notes")
      .send({ note: " " })
      .expect(400);
  });

  it("denies an unrelated account manager", async () => {
    await api(otherManager, "post", "/api/v1/invoices/test-invoice/notes")
      .send({ note: "Not allowed" })
      .expect(403);
  });
});

describe("GET /api/v1/invoices/:invoiceId/events", () => {
  it("returns the merged timeline in newest-first order", async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: "test-invoice",
      subscription: {
        ownerId: owner.id,
        collaborators: [],
      },
    });
    prisma.invoiceEvent.findMany.mockResolvedValue([
      {
        id: "event-1",
        type: "NOTE",
        note: "Invoice note",
        actor: owner,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);
    prisma.creditNote.findMany.mockResolvedValue([
      {
        id: "credit-1",
        amount: "25.00",
        reason: "Service adjustment",
        createdBy: owner,
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
      },
    ]);

    const response = await api(owner, "get", "/api/v1/invoices/test-invoice/events")
      .expect(200);

    expect(response.body.data).toMatchObject({
      invoiceId: "test-invoice",
      timeline: [
        {
          id: "credit-1",
          type: "CREDIT_NOTE",
          amount: "25.00",
          reason: "Service adjustment",
        },
        {
          id: "event-1",
          type: "NOTE",
          note: "Invoice note",
          actor: owner,
        },
      ],
    });
  });

  it("denies an unrelated account manager", async () => {
    prisma.invoice.findUnique.mockResolvedValue({
      id: "test-invoice",
      subscription: {
        ownerId: owner.id,
        collaborators: [],
      },
    });

    await api(otherManager, "get", "/api/v1/invoices/test-invoice/events")
      .expect(403);
  });
});

describe("GET /api/v1/invoices/subscription/:subscriptionId", () => {
  it("returns invoices for an accessible subscription", async () => {
    prisma.invoice.findMany.mockResolvedValue([makeInvoice()]);

    const response = await api(owner, "get", `/api/v1/invoices/subscription/${subscription.id}`)
      .expect(200);

    expect(response.body.data).toHaveLength(1);
  });

  it("returns 404 for an unknown subscription", async () => {
    prisma.subscription.findUnique.mockResolvedValue(null);

    await api(owner, "get", "/api/v1/invoices/subscription/missing")
      .expect(404);
  });

  it("denies an unrelated account manager", async () => {
    await api(otherManager, "get", `/api/v1/invoices/subscription/${subscription.id}`)
      .expect(403);
  });
});

describe("POST /api/v1/invoices/bulk-generate", () => {
  it("generates invoices for active subscriptions as an admin", async () => {
    const response = await api(admin, "post", "/api/v1/invoices/bulk-generate")
      .send({ dueDate: "2026-12-31" })
      .expect(200);

    expect(response.body.data).toEqual({
      generated: expect.arrayContaining([
        expect.objectContaining({ subscriptionId: subscription.id }),
      ]),
      skipped: [],
      failed: [],
    });
    expect(prisma.subscription.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { archivedAt: null } })
    );
  });

  it("denies account managers", async () => {
    await api(owner, "post", "/api/v1/invoices/bulk-generate")
      .send({ dueDate: "2026-12-31" })
      .expect(403);
  });

  it("rejects an invalid due date", async () => {
    await api(admin, "post", "/api/v1/invoices/bulk-generate")
      .send({ dueDate: "2026-02-30" })
      .expect(400);
  });

  it("reports an existing invoice as skipped", async () => {
    prisma.invoice.findFirst.mockResolvedValue(makeInvoice("DRAFT"));

    const response = await api(admin, "post", "/api/v1/invoices/bulk-generate")
      .send({ dueDate: "2026-12-31" })
      .expect(200);

    expect(response.body.data.skipped).toHaveLength(1);
    expect(response.body.data.generated).toHaveLength(0);
  });
});

describe("GET /api/v1/invoices/receivables/export", () => {
  it("returns an admin CSV containing issued receivables", async () => {
    prisma.invoice.findMany.mockResolvedValue([
      {
        ...makeInvoice("ISSUED"),
        subscription,
      },
    ]);

    const response = await api(admin, "get", "/api/v1/invoices/receivables/export")
      .expect(200)
      .expect("Content-Type", /text\/csv/);

    expect(response.text).toContain('"Invoice ID","Customer","Billing Email"');
    expect(response.text).toContain('"Example Customer"');
    expect(response.text).toContain('"ISSUED"');
  });

  it("restricts account-manager exports to owned or collaborated subscriptions", async () => {
    await api(owner, "get", "/api/v1/invoices/receivables/export").expect(200);

    const where = prisma.invoice.findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain(owner.id);
  });
});
