import { Timestamp } from "firebase/firestore";
import { describe, expect, it } from "vitest";
import { ALMOST_READY_MS, orderProgressLabel } from "@/lib/table-orders";

describe("order progress", () => {
  it("shows an estimated almost-ready status only after 15 minutes of cooking", () => {
    const start = 1_000_000;
    const order = { status: "preparing" as const, preparingStartedAt: Timestamp.fromMillis(start) };
    expect(orderProgressLabel(order, start + ALMOST_READY_MS - 1)).toBe("Being prepared");
    expect(orderProgressLabel(order, start + ALMOST_READY_MS)).toBe("Almost ready (estimated)");
  });

  it("keeps the actual status for old orders without a start time and completed orders", () => {
    expect(orderProgressLabel({ status: "preparing" }, 2_000_000)).toBe("Being prepared");
    expect(
      orderProgressLabel(
        {
          status: "served",
          preparingStartedAt: Timestamp.fromMillis(0),
        },
        2_000_000,
      ),
    ).toBe("Served");
  });
});
