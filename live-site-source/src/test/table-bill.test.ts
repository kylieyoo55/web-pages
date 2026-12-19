import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  adminDb: vi.fn(),
  loadTables: vi.fn(),
  stripe: vi.fn(),
}));

vi.mock("@/lib/server/services.server", () => mocks);
vi.mock("@/lib/server/discord.server", () => ({ notifyDiscord: vi.fn() }));

import { tableBill } from "@/lib/server/table-payments.server";

function order(id: string, data: Record<string, unknown>) {
  return {
    id,
    data: () => data,
    get: (field: string) => data[field],
  };
}

describe("table bill after table changes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("combines moved and newly placed unpaid orders, excluding already-paid food", async () => {
    const orders = [
      order("moved-order", {
        status: "preparing",
        tableName: "T13",
        items: [{ id: "dish", name: "Bibimbap", price: "$10 NZD", qty: 1 }],
      }),
      order("new-order", {
        status: "new",
        tableName: "T13",
        items: [{ id: "dish", name: "Bibimbap", price: "$10 NZD", qty: 2 }],
      }),
      order("paid-order", {
        status: "served",
        paidOnline: true,
        tableName: "T13",
        items: [{ id: "dish", name: "Bibimbap", price: "$10 NZD", qty: 1 }],
      }),
    ];
    const db = {
      collection: (name: string) => {
        if (name === "table_keys") {
          return {
            doc: () => ({ get: async () => ({ exists: true, get: () => "valid-key" }) }),
          };
        }
        if (name === "orders") {
          return {
            where: () => ({
              where: () => ({ get: async () => ({ docs: orders }) }),
            }),
          };
        }
        return {
          get: async () => ({
            docs: [{ id: "dish", get: () => "$12 NZD" }],
          }),
        };
      },
    };
    mocks.adminDb.mockReturnValue(db);

    await expect(tableBill("t13", "valid-key")).resolves.toMatchObject({
      tableName: "T13",
      orderIds: ["moved-order", "new-order"],
      lines: [{ name: "Bibimbap", qty: 3, unitCents: 1200 }],
      totalCents: 3600,
    });
  });
});
