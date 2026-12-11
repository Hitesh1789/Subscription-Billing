import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";

process.env.JWT_SECRET = "dashboard-alert-test-secret";

const admin = {
  id: "dashboard-admin",
  name: "Dashboard Admin",
  email: "dashboard-admin@example.test",
  role: "BILLING_ADMIN",
};

const manager = {
  id: "dashboard-manager",
  name: "Dashboard Manager",
  email: "dashboard-manager@example.test",
  role: "ACCOUNT_MANAGER",
};

const users = new Map([
  [admin.id, admin],
  [manager.id, manager],
]);

const prisma = {
  user: {
    findUnique: jest.fn(),
  },
  invoice: {
    count: jest.fn(),
    aggregate: jest.fn(),
    groupBy: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    updateMany: jest.fn(),
  },
  invoiceEvent: {
    create: jest.fn(),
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

const getUtcToday = () => {
  const now = new Date();
  return new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  ));
};

const dateBeforeToday = (days = 1) => {
  const date = getUtcToday();
  date.setUTCDate(date.getUTCDate() - days);
  return date;
};

const makeOverdueInvoice = (overrides = {}) => ({
  id: "overdue-invoice",
  subscriptionId: "overdue-subscription",
  status: "ISSUED",
  dueDate: dateBeforeToday(),
  alertDismissedForDueDate: null,
  subscription: {
    customerName: "Overdue Customer",
    billingEmail: "overdue@example.test",
    planName: "Standard",
  },
  ...overrides,
});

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
  prisma.invoice.count.mockResolvedValue(0);
  prisma.invoice.aggregate.mockResolvedValue({ _sum: { amount: null } });
  prisma.invoice.groupBy.mockResolvedValue([]);
  prisma.invoice.findMany.mockResolvedValue([]);
  prisma.invoice.findUnique.mockResolvedValue(null);
  prisma.invoice.updateMany.mockResolvedValue({ count: 1 });
  prisma.invoiceEvent.create.mockResolvedValue({ id: "alert-event" });
  prisma.$transaction.mockImplementation(async (operation) =>
    Array.isArray(operation)
      ? Promise.all(operation)
      : operation(prisma)
  );
});

afterEach(() => {
  jest.useRealTimers();
});

describe("GET /api/v1/dashboard/stats", () => {
  it("returns all four headline metrics", async () => {
    prisma.invoice.count
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(2);
    prisma.invoice.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 230.75 } })
      .mockResolvedValueOnce({ _sum: { amount: 900.1 } });

    const response = await api(admin, "get", "/api/v1/dashboard/stats")
      .expect(200);

    expect(response.body.data).toMatchObject({
      issuedThisMonth: 4,
      collectedThisMonth: "230.75",
      totalReceivables: "900.10",
      overdueInvoices: 2,
    });
  });

  it("does not apply subscription access filters for an admin", async () => {
    await api(admin, "get", "/api/v1/dashboard/stats").expect(200);

    expect(prisma.invoice.count.mock.calls[0][0].where).not.toHaveProperty(
      "subscription"
    );
    expect(prisma.invoice.aggregate.mock.calls[0][0].where).not.toHaveProperty(
      "subscription"
    );
    expect(prisma.invoice.groupBy.mock.calls[0][0].where).toEqual({});
    expect(prisma.invoice.findMany.mock.calls[0][0].where).toEqual({});
  });

  it("limits an account manager to owned and collaborated subscriptions", async () => {
    await api(manager, "get", "/api/v1/dashboard/stats").expect(200);

    const where = prisma.invoice.count.mock.calls[0][0].where;
    expect(where.subscription.is.OR).toEqual([
      { ownerId: manager.id },
      { collaborators: { some: { userId: manager.id } } },
    ]);
    expect(prisma.invoice.aggregate.mock.calls[0][0].where.subscription).toEqual(
      where.subscription
    );
    expect(prisma.invoice.groupBy.mock.calls[0][0].where.subscription).toEqual(
      where.subscription
    );
    expect(prisma.invoice.findMany.mock.calls[0][0].where.subscription).toEqual(
      where.subscription
    );
  });

  it("returns invoice counts by status and plan", async () => {
    prisma.invoice.groupBy.mockResolvedValue([
      { status: "DRAFT", _count: { _all: 2 } },
      { status: "PAID", _count: { _all: 3 } },
    ]);
    prisma.invoice.findMany
      .mockResolvedValueOnce([
        { subscription: { planName: "Basic" } },
        { subscription: { planName: "Basic" } },
        { subscription: { planName: "Pro" } },
      ])
      .mockResolvedValueOnce([]);

    const response = await api(admin, "get", "/api/v1/dashboard/stats")
      .expect(200);

    expect(response.body.data.statusBreakdown).toEqual([
      { status: "DRAFT", count: 2 },
      { status: "PAID", count: 3 },
    ]);
    expect(response.body.data.planBreakdown).toEqual([
      { planName: "Basic", count: 2 },
      { planName: "Pro", count: 1 },
    ]);
  });

  it("returns revenue for exactly the last eight weeks", async () => {
    const now = new Date();
    const today = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate()
    ));
    const currentWeekStart = new Date(today);
    const weekday = currentWeekStart.getUTCDay();
    currentWeekStart.setUTCDate(
      currentWeekStart.getUTCDate() - ((weekday + 6) % 7)
    );
    const firstWeekStart = new Date(currentWeekStart);
    firstWeekStart.setUTCDate(firstWeekStart.getUTCDate() - 49);
    const firstWeekPayment = new Date(firstWeekStart);
    firstWeekPayment.setUTCHours(12);
    const currentWeekPayment = new Date(currentWeekStart);
    currentWeekPayment.setUTCDate(currentWeekPayment.getUTCDate() + 1);
    currentWeekPayment.setUTCHours(12);

    prisma.invoice.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { amount: "12.34", paidAt: firstWeekPayment },
        { amount: "5.00", paidAt: currentWeekPayment },
      ]);

    const response = await api(admin, "get", "/api/v1/dashboard/stats")
      .expect(200);

    const { weeklyRevenue } = response.body.data;
    expect(weeklyRevenue).toHaveLength(8);
    expect(weeklyRevenue[0]).toEqual({
      weekStart: firstWeekStart.toISOString().slice(0, 10),
      revenue: "12.34",
    });
    expect(weeklyRevenue[7]).toEqual({
      weekStart: currentWeekStart.toISOString().slice(0, 10),
      revenue: "5.00",
    });
  });

  it("returns zero metrics and eight zero-revenue weeks for empty results", async () => {
    const response = await api(admin, "get", "/api/v1/dashboard/stats")
      .expect(200);

    expect(response.body.data).toMatchObject({
      issuedThisMonth: 0,
      collectedThisMonth: "0.00",
      totalReceivables: "0.00",
      overdueInvoices: 0,
      statusBreakdown: [],
      planBreakdown: [],
    });
    expect(response.body.data.weeklyRevenue).toHaveLength(8);
    expect(
      response.body.data.weeklyRevenue.every((week) => week.revenue === "0.00")
    ).toBe(true);
  });
});

describe("GET /api/v1/alerts", () => {
  it("fetches overdue ISSUED invoices and requests filters excluding dismissed alerts", async () => {
    const alert = makeOverdueInvoice();
    prisma.invoice.findMany.mockResolvedValue([alert]);

    const response = await api(admin, "get", "/api/v1/alerts").expect(200);
    const where = prisma.invoice.findMany.mock.calls[0][0].where;

    expect(where).toMatchObject({
      status: "ISSUED",
      alertDismissedForDueDate: null,
    });
    expect(where.dueDate.lt.getTime()).toBe(getUtcToday().getTime());
    expect(response.body.data).toMatchObject({
      count: 1,
      alerts: [
        expect.objectContaining({
          id: alert.id,
          dueDate: alert.dueDate.toISOString(),
          status: alert.status,
        }),
      ],
    });
  });

  it("scopes an account manager's overdue alerts to owned and collaborated subscriptions", async () => {
    await api(manager, "get", "/api/v1/alerts").expect(200);

    const where = prisma.invoice.findMany.mock.calls[0][0].where;
    expect(where.subscription.is.OR).toEqual([
      { ownerId: manager.id },
      { collaborators: { some: { userId: manager.id } } },
    ]);
  });
});

describe("PATCH /api/v1/alerts/:invoiceId/dismiss", () => {
  it("allows an admin to dismiss an overdue ISSUED alert", async () => {
    const invoice = makeOverdueInvoice();
    prisma.invoice.findUnique.mockResolvedValue(invoice);

    const response = await api(admin, "patch", `/api/v1/alerts/${invoice.id}/dismiss`)
      .expect(200);

    expect(response.body.data).toBeNull();
    expect(prisma.invoice.updateMany).toHaveBeenCalledWith({
      where: {
        id: invoice.id,
        status: "ISSUED",
        dueDate: invoice.dueDate,
        alertDismissedForDueDate: null,
      },
      data: { alertDismissedForDueDate: invoice.dueDate },
    });
    expect(prisma.invoiceEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        invoiceId: invoice.id,
        type: "ALERT_DISMISSED",
        actorId: admin.id,
      }),
    });
  });

  it("returns 403 when an account manager tries to dismiss an alert", async () => {
    await api(manager, "patch", "/api/v1/alerts/overdue-invoice/dismiss")
      .expect(403);

    expect(prisma.invoice.findUnique).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown invoice", async () => {
    prisma.invoice.findUnique.mockResolvedValue(null);

    await api(admin, "patch", "/api/v1/alerts/missing-invoice/dismiss")
      .expect(404);
  });

  it.each([
    ["PAID", dateBeforeToday()],
    ["VOID", dateBeforeToday()],
    ["ISSUED", new Date(getUtcToday().getTime() + 86400000)],
  ])("rejects a %s invoice that is not overdue", async (status, dueDate) => {
    prisma.invoice.findUnique.mockResolvedValue(
      makeOverdueInvoice({ status, dueDate })
    );

    await api(admin, "patch", "/api/v1/alerts/overdue-invoice/dismiss")
      .expect(400);

    expect(prisma.invoice.updateMany).not.toHaveBeenCalled();
  });

  it("rejects an alert already dismissed for the current due date", async () => {
    const invoice = makeOverdueInvoice();
    invoice.alertDismissedForDueDate = invoice.dueDate;
    prisma.invoice.findUnique.mockResolvedValue(invoice);

    await api(admin, "patch", `/api/v1/alerts/${invoice.id}/dismiss`)
      .expect(400);
  });

  it("returns a previously dismissed alert after its due date changes and passes", async () => {
    const oldDueDate = dateBeforeToday(10);
    const newDueDate = dateBeforeToday(1);
    let databaseInvoice = makeOverdueInvoice({
      dueDate: oldDueDate,
      alertDismissedForDueDate: oldDueDate,
    });

    prisma.invoice.findMany.mockImplementation(async ({ where }) => {
      if (
        databaseInvoice.status === where.status &&
        databaseInvoice.dueDate < where.dueDate.lt &&
        databaseInvoice.alertDismissedForDueDate === null
      ) {
        return [databaseInvoice];
      }

      return [];
    });

    const dismissedResponse = await api(admin, "get", "/api/v1/alerts")
      .expect(200);
    expect(dismissedResponse.body.data.count).toBe(0);

    // Simulate the database state after a due-date change; no invoice API is called.
    databaseInvoice = {
      ...databaseInvoice,
      dueDate: newDueDate,
      alertDismissedForDueDate: null,
    };

    const reappearedResponse = await api(admin, "get", "/api/v1/alerts")
      .expect(200);

    expect(reappearedResponse.body.data).toMatchObject({
      count: 1,
      alerts: [
        expect.objectContaining({
          id: databaseInvoice.id,
          dueDate: databaseInvoice.dueDate.toISOString(),
        }),
      ],
    });
  });
});
