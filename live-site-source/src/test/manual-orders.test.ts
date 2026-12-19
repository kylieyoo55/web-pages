import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  adminDb: vi.fn(),
  loadTables: vi.fn(),
  add: vi.fn(),
}));

vi.mock("@/lib/server/services.server", () => mocks);

import { createManualOrder } from "@/lib/server/manual-orders.server";

const admin = { uid: "admin", email: "admin@example.com", name: "", isAdmin: true };

function setup(menu: Record<string, unknown>[]) {
  const db = {
    collection: (name: string) =>
      name === "menu_items"
        ? {
            get: async () => ({
              empty: false,
              docs: menu.map((data) => ({ ...data, id: data["id"], data: () => data })),
            }),
          }
        : { add: mocks.add },
  };
  mocks.adminDb.mockReturnValue(db);
  mocks.loadTables.mockResolvedValue([{ id: "t3", name: "T3", seats: 4, active: true }]);
  return db;
}

describe("manual staff orders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.add.mockResolvedValue({ id: "new-order" });
  });

  it("uses the saved menu price and adds the order unpaid for the selected table", async () => {
    const db = setup([{ id: "bibimbap", name: "Bibimbap", price: "$20 NZD", soldOut: false }]);
    await expect(
      createManualOrder(admin, {
        tableId: "t3",
        items: [{ id: "bibimbap", qty: 2 }],
        note: "  No onions  ",
      }),
    ).resolves.toEqual({ orderId: "new-order", tableName: "T3" });

    expect(mocks.loadTables).toHaveBeenCalledWith(db);
    expect(mocks.add).toHaveBeenCalledWith(
      expect.objectContaining({
        tableId: "t3",
        tableName: "T3",
        items: [{ id: "bibimbap", name: "Bibimbap", price: "$20 NZD", qty: 2 }],
        note: "No onions",
        status: "new",
        staffEntered: true,
      }),
    );
  });

  it("rejects non-admin users and sold-out menu items", async () => {
    setup([{ id: "bibimbap", name: "Bibimbap", price: "$20 NZD", soldOut: true }]);
    await expect(
      createManualOrder(
        { ...admin, isAdmin: false },
        {
          tableId: "t3",
          items: [{ id: "bibimbap", qty: 1 }],
          note: "",
        },
      ),
    ).rejects.toThrow("administrator");
    await expect(
      createManualOrder(admin, {
        tableId: "t3",
        items: [{ id: "bibimbap", qty: 1 }],
        note: "",
      }),
    ).rejects.toThrow("sold out");
    expect(mocks.add).not.toHaveBeenCalled();
  });
});
