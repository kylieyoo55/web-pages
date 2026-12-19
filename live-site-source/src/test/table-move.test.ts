import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  adminDb: vi.fn(),
  loadTables: vi.fn(),
  stripe: vi.fn(),
}));

vi.mock("@/lib/server/services.server", () => mocks);
vi.mock("@/lib/server/discord.server", () => ({ notifyDiscord: vi.fn() }));

import { moveTableOrders, startTablePayment } from "@/lib/server/table-payments.server";

const admin = { uid: "admin", email: "admin@example.com", name: "", isAdmin: true };

function setup(
  source: Record<string, unknown>[],
  target: Record<string, unknown>[],
  locked = false,
) {
  const updates: { ref: string; data: unknown }[] = [];
  const orderDocs = (items: Record<string, unknown>[]) =>
    items.map((data, i) => ({ ref: String(i), data: () => data }));
  const db = {
    collection: (name: string) =>
      name === "table_payment_locks"
        ? {
            doc: (id: string) => ({
              type: "lock",
              id,
              get: async () => ({ exists: locked, get: () => "cs_test" }),
            }),
          }
        : {
            where: (_field: string, _op: string, id: string) => ({
              where: () => ({ type: "query", id }),
            }),
          },
    runTransaction: async (run: (tx: unknown) => Promise<unknown>) =>
      run({
        get: async (ref: { type: string; id: string }) =>
          ref.type === "lock"
            ? { exists: locked }
            : { docs: orderDocs(ref.id === "a" ? source : target) },
        update: (ref: string, data: unknown) => updates.push({ ref, data }),
      }),
  };
  mocks.adminDb.mockReturnValue(db);
  mocks.loadTables.mockResolvedValue([{ id: "b", name: "T2", active: true }]);
  mocks.stripe.mockReturnValue({
    checkout: {
      sessions: {
        list: () => (async function* () {})(),
        retrieve: async () => ({ status: "open", payment_status: "unpaid" }),
      },
    },
  });
  return updates;
}

describe("table checkout", () => {
  beforeEach(() => vi.clearAllMocks());

  it("locks the table before creating a checkout and stores the session", async () => {
    const createLock = vi.fn();
    const updateLock = vi.fn();
    const createSession = vi
      .fn()
      .mockResolvedValue({ id: "cs_test", url: "https://checkout.test" });
    const db = {
      collection: (name: string) => {
        if (name === "table_keys") {
          return { doc: () => ({ get: async () => ({ exists: true, get: () => "table-key" }) }) };
        }
        if (name === "table_payment_locks") {
          return {
            doc: () => ({
              get: async () => ({ exists: false }),
              update: updateLock,
            }),
          };
        }
        if (name === "orders") {
          return {
            where: () => ({
              where: () => ({
                get: async () => ({
                  docs: [
                    {
                      id: "order-1",
                      data: () => ({ status: "new" }),
                      get: (field: string) =>
                        field === "items"
                          ? [{ id: "dish", name: "Dish", price: "$10", qty: 1 }]
                          : "T1",
                    },
                  ],
                }),
              }),
            }),
          };
        }
        return { get: async () => ({ docs: [] }) };
      },
      runTransaction: async (run: (tx: unknown) => Promise<unknown>) =>
        run({ get: async () => ({ exists: false }), create: createLock }),
    };
    mocks.adminDb.mockReturnValue(db);
    mocks.stripe.mockReturnValue({ checkout: { sessions: { create: createSession } } });

    await expect(startTablePayment("a", "table-key", "https://example.com")).resolves.toBe(
      "https://checkout.test",
    );
    expect(createLock).toHaveBeenCalledOnce();
    expect(createLock.mock.invocationCallOrder[0]!).toBeLessThan(
      createSession.mock.invocationCallOrder[0]!,
    );
    expect(updateLock).toHaveBeenCalledWith({ sessionId: "cs_test" });
  });
});

describe("moving table orders", () => {
  beforeEach(() => vi.clearAllMocks());

  it("moves all non-cancelled source orders, keeping each payment status unchanged", async () => {
    const updates = setup(
      [
        { status: "new" },
        { status: "served" },
        { status: "paid" },
        { status: "new", paidOnline: true },
        { status: "preparing", paidOnline: true },
        { status: "served", paidOnline: true },
        { status: "cancelled" },
      ],
      [],
    );
    await expect(moveTableOrders(admin, "a", "b")).resolves.toEqual({ count: 6, tableName: "T2" });
    expect(updates).toEqual([
      { ref: "0", data: { tableId: "b", tableName: "T2" } },
      { ref: "1", data: { tableId: "b", tableName: "T2" } },
      { ref: "2", data: { tableId: "b", tableName: "T2" } },
      { ref: "3", data: { tableId: "b", tableName: "T2" } },
      { ref: "4", data: { tableId: "b", tableName: "T2" } },
      { ref: "5", data: { tableId: "b", tableName: "T2" } },
    ]);
  });

  it("allows combining moved orders with an existing destination bill", async () => {
    const updates = setup(
      [{ status: "new" }],
      [{ status: "served" }, { status: "preparing", paidOnline: true }],
    );
    await expect(moveTableOrders(admin, "a", "b")).resolves.toEqual({ count: 1, tableName: "T2" });
    expect(updates).toEqual([{ ref: "0", data: { tableId: "b", tableName: "T2" } }]);
  });

  it("refuses to move when an online payment is in progress", async () => {
    const updates = setup([{ status: "new" }], [], true);
    await expect(moveTableOrders(admin, "a", "b")).rejects.toThrow("Online payment is in progress");
    expect(updates).toEqual([]);
  });

  it("refuses an older checkout that has no payment lock", async () => {
    const updates = setup([{ status: "new" }], []);
    mocks.stripe.mockReturnValue({
      checkout: {
        sessions: {
          list: () =>
            (async function* () {
              yield { metadata: { kind: "table", tableId: "a" }, status: "open" };
            })(),
        },
      },
    });
    await expect(moveTableOrders(admin, "a", "b")).rejects.toThrow("Online payment is in progress");
    expect(updates).toEqual([]);
  });

  it("refuses non-admin callers", async () => {
    await expect(moveTableOrders({ ...admin, isAdmin: false }, "a", "b")).rejects.toThrow(
      "administrator",
    );
    expect(mocks.adminDb).not.toHaveBeenCalled();
  });
});
