import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  adminDb: vi.fn(),
  stripe: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  checkoutCreate: vi.fn(),
  checkoutRetrieve: vi.fn(),
}));

vi.mock("@/lib/server/services.server", () => mocks);

import {
  applyTakeawayPayment,
  createTakeawayOrder,
  releaseExpiredTakeawayPayment,
} from "@/lib/server/takeaway.server";

const menuItem = {
  id: "bibimbap",
  name: "Bibimbap",
  price: "$20 NZD",
  soldOut: false,
};

function setup(existing: { status: string }[] = []) {
  const stored: Record<string, unknown>[] = [];
  const db = {
    collection: (name: string) => {
      if (name === "menu_items") {
        return {
          get: async () => ({
            empty: false,
            docs: [{ id: menuItem.id, data: () => menuItem }],
          }),
        };
      }
      return {
        doc: (id?: string) => {
          const ref = { id: id ?? "generated-123456" };
          return {
            ...ref,
            update: mocks.update,
          };
        },
        where: () => ({ kind: "query" }),
      };
    },
    runTransaction: async (run: (tx: unknown) => Promise<unknown>) =>
      run({
        get: async (ref: { kind?: string }) =>
          ref.kind === "query"
            ? {
                docs: existing.map((item) => ({
                  get: (field: string) => item[field as keyof typeof item],
                })),
              }
            : {
                exists: true,
                get: (field: string) => currentOrder[field],
              },
        create: (ref: unknown, data: Record<string, unknown>) => {
          mocks.create(ref, data);
          stored.push(data);
          Object.assign(currentOrder, data);
        },
        update: (_ref: unknown, data: Record<string, unknown>) => {
          mocks.update(data);
          Object.assign(currentOrder, data);
        },
      }),
  };
  const currentOrder: Record<string, unknown> = {
    paymentId: "payment-123",
    status: "pendingPayment",
    pickupWaitMinutes: 30,
    estimatedReadyAt: 123456,
  };
  mocks.adminDb.mockReturnValue(db);
  mocks.stripe.mockReturnValue({
    checkout: {
      sessions: {
        create: mocks.checkoutCreate,
        retrieve: mocks.checkoutRetrieve,
      },
    },
  });
  return { stored, currentOrder };
}

describe("takeaway orders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.create.mockClear();
    mocks.update.mockClear();
    mocks.checkoutCreate.mockResolvedValue({ id: "cs_takeaway", url: "https://checkout.test" });
    mocks.checkoutRetrieve.mockReset();
  });

  it("uses the current kitchen queue and saves a pay-at-pickup order", async () => {
    const { stored } = setup([
      { status: "new" },
      { status: "preparing" },
      { status: "pendingPayment" },
      { status: "ready" },
      { status: "served" },
      { status: "cancelled" },
    ]);

    await expect(
      createTakeawayOrder(
        {
          name: "Guest",
          phone: "021123456",
          email: "",
          note: "",
          payment: "pickup",
          items: [{ id: "bibimbap", qty: 2 }],
        },
        "https://ktable.test",
      ),
    ).resolves.toEqual({
      orderCode: "123456",
      pickupWaitMinutes: 35,
      estimatedReadyAt: expect.any(Number),
    });

    expect(stored[0]).toMatchObject({
      orderType: "takeaway",
      tableName: "Takeaway",
      pickupName: "Guest",
      items: [{ id: "bibimbap", name: "Bibimbap", price: "$20 NZD", qty: 2 }],
      status: "new",
      pickupWaitMinutes: 35,
      paidOnline: false,
      paidAtCounter: false,
    });
    expect(mocks.checkoutCreate).not.toHaveBeenCalled();
  });

  it("creates an advance Stripe checkout while reserving a queue position", async () => {
    const { stored } = setup([{ status: "preparing" }]);
    await expect(
      createTakeawayOrder(
        {
          name: "Guest",
          phone: "021123456",
          email: "guest@example.com",
          note: "",
          payment: "online",
          items: [{ id: "bibimbap", qty: 1 }],
        },
        "https://ktable.test",
      ),
    ).resolves.toMatchObject({
      pickupWaitMinutes: 25,
      url: "https://checkout.test",
    });
    expect(stored[0]).toMatchObject({ status: "pendingPayment", pickupWaitMinutes: 25 });
    expect(mocks.checkoutCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        customer_email: "guest@example.com",
        metadata: expect.objectContaining({ kind: "takeaway", orderId: "generated-123456" }),
        success_url: "https://ktable.test/takeaway?session_id={CHECKOUT_SESSION_ID}",
      }),
    );
  });

  it("marks the order paid and sends it to the kitchen after Stripe confirms payment", async () => {
    const { currentOrder } = setup();
    const session = {
      id: "cs_takeaway",
      payment_status: "paid",
      metadata: { kind: "takeaway", orderId: "generated-123456", paymentId: "payment-123" },
    } as never;

    await expect(applyTakeawayPayment(session)).resolves.toEqual({
      orderCode: "123456",
      pickupWaitMinutes: 30,
      estimatedReadyAt: 123456,
    });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "new",
        paidOnline: true,
        paymentSessionId: "cs_takeaway",
      }),
    );
    expect(currentOrder["status"]).toBe("new");
  });

  it("cancels the reserved order when Stripe checkout expires", async () => {
    setup();
    await releaseExpiredTakeawayPayment({
      metadata: { orderId: "generated-123456", paymentId: "payment-123" },
    } as never);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ status: "cancelled" }));
  });
});
