import { describe, expect, it } from "vitest";
import {
  addDays,
  aucklandDate,
  depositFor,
  isActive,
  overlaps,
  refundable,
  startEpoch,
} from "@/lib/booking";

describe("booking rules", () => {
  it("converts Auckland wall time to the right instant (NZST and NZDT)", () => {
    // Winter, UTC+12: 18:00 in Auckland is 06:00 UTC.
    expect(new Date(startEpoch("2026-07-10", 18 * 60)).toISOString()).toBe(
      "2026-07-10T06:00:00.000Z",
    );
    // Summer, UTC+13: 18:00 in Auckland is 05:00 UTC.
    expect(new Date(startEpoch("2026-12-20", 18 * 60)).toISOString()).toBe(
      "2026-12-20T05:00:00.000Z",
    );
  });

  it("knows Auckland's date", () => {
    // 2026-12-15 11:30 UTC is already 2026-12-16 in Auckland.
    expect(aucklandDate(Date.parse("2026-12-15T11:30:00Z"))).toBe("2026-12-16");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("refunds only 24h or more before the booking", () => {
    const start = startEpoch("2026-12-20", 18 * 60);
    const r = { date: "2026-12-20", startMins: 18 * 60 };
    expect(refundable(r, start - 24 * 3600_000)).toBe(true);
    expect(refundable(r, start - 24 * 3600_000 + 1)).toBe(false);
  });

  it("blocks a table for 90 minutes", () => {
    expect(overlaps(18 * 60, 19 * 60)).toBe(true);
    expect(overlaps(18 * 60, 19 * 60 + 30)).toBe(false);
  });

  it("charges a flat $10 per table and frees tables when an unpaid hold expires", () => {
    expect(depositFor(4)).toBe(1000);
    expect(depositFor(1)).toBe(1000);
    expect(isActive({ status: "PendingPayment", holdExpiresAt: 1000 }, 999)).toBe(true);
    expect(isActive({ status: "PendingPayment", holdExpiresAt: 1000 }, 1001)).toBe(false);
    expect(isActive({ status: "Cancelled", holdExpiresAt: 0 })).toBe(false);
  });
});
