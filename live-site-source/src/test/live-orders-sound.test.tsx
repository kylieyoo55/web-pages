import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listeners: [] as ((snapshot: { docs: { id: string; data: () => object }[] }) => void)[],
  frequencies: [] as number[][],
  updateDoc: vi.fn().mockResolvedValue(undefined),
  speak: vi.fn(),
  moveOrders: vi.fn().mockResolvedValue({ count: 1, tableName: "T13" }),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: { queryKey: string[] }) => ({
    data:
      options.queryKey[0] === "tables"
        ? {
            tables: [
              { id: "t1", name: "T1", active: true },
              { id: "t13", name: "T13", active: true },
            ],
          }
        : [],
  }),
}));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn(() => "order-ref"),
  updateDoc: mocks.updateDoc,
  serverTimestamp: () => "server-time",
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: (
    _query: unknown,
    callback: (snapshot: { docs: { id: string; data: () => object }[] }) => void,
  ) => {
    mocks.listeners.push(callback);
    return () => {};
  },
}));
vi.mock("@/lib/firebase", () => ({
  db: () => ({}),
  withTimeout: (promise: Promise<unknown>) => promise,
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { getIdToken: async () => "token" } }) }));
vi.mock("@/lib/menu", () => ({ menuQuery: { queryKey: ["menu"] } }));
vi.mock("@/lib/table-pay-fns", () => ({ moveOrders: mocks.moveOrders }));
vi.mock("@/lib/table-orders", () => ({
  tablesQuery: { queryKey: ["tables"] },
  callInfo: () => ({ type: "napkins", label: "Napkins", emoji: "" }),
  linesTotalCents: () => 0,
  money: () => "$0.00",
  timeAgo: () => "just now",
}));

import { LiveOrders } from "@/components/admin/LiveOrders";

function snapshot(items: { id: string; data: object }[]) {
  return {
    docs: items.map(({ id, data }) => ({
      id,
      data: () => ({ tableId: "t1", tableName: "T1", ...data }),
    })),
  };
}

describe("live order sounds", () => {
  beforeEach(() => {
    mocks.listeners.length = 0;
    mocks.frequencies.length = 0;
    mocks.updateDoc.mockClear();
    mocks.speak.mockClear();
    mocks.moveOrders.mockClear();
    vi.stubGlobal("speechSynthesis", { speak: mocks.speak });
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        constructor(public text: string) {}
      },
    );
    vi.stubGlobal(
      "AudioContext",
      class {
        currentTime = 0;
        destination = {};
        notes: number[] = [];
        constructor() {
          mocks.frequencies.push(this.notes);
        }
        createOscillator() {
          const notes = this.notes;
          return {
            frequency: {
              set value(value: number) {
                notes.push(value);
              },
            },
            connect: () => ({ connect: () => {} }),
            start: () => {},
            stop: () => {},
          };
        }
        createGain() {
          return { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} } };
        }
      },
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("plays different sounds for new orders and service calls, not existing items", () => {
    render(<LiveOrders />);
    act(() => {
      mocks.listeners[0]!(snapshot([{ id: "old-order", data: { status: "new", items: [] } }]));
      mocks.listeners[1]!(snapshot([]));
    });

    expect(mocks.frequencies).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /turn sound on/i }));
    mocks.frequencies.length = 0;

    act(() => {
      mocks.listeners[1]!(snapshot([{ id: "call", data: { type: "napkins" } }]));
      mocks.listeners[0]!(
        snapshot([
          { id: "old-order", data: { status: "new", items: [] } },
          { id: "new-order", data: { status: "new", items: [] } },
        ]),
      );
    });
    expect(mocks.frequencies).toEqual([
      [659, 784, 988, 784, 1047],
      [880, 1320],
    ]);

    fireEvent.click(screen.getByRole("button", { name: /sound on/i }));
    act(() =>
      mocks.listeners[1]!(
        snapshot([
          { id: "call", data: { type: "napkins" } },
          { id: "another", data: { type: "napkins" } },
        ]),
      ),
    );
    expect(mocks.frequencies).toHaveLength(2);
  });

  it("records the server time when cooking starts", () => {
    render(<LiveOrders />);
    act(() => {
      mocks.listeners[0]!(snapshot([{ id: "order", data: { status: "new", items: [] } }]));
      mocks.listeners[1]!(snapshot([]));
    });
    fireEvent.click(screen.getByRole("button", { name: /start cooking/i }));
    expect(mocks.updateDoc).toHaveBeenCalledWith("order-ref", {
      status: "preparing",
      preparingStartedAt: "server-time",
    });
  });

  it("announces new online payments once per table and stays quiet when muted", () => {
    render(<LiveOrders />);
    act(() => {
      mocks.listeners[0]!(
        snapshot([{ id: "old", data: { status: "served", paidOnline: true, items: [] } }]),
      );
      mocks.listeners[1]!(snapshot([]));
    });
    fireEvent.click(screen.getByRole("button", { name: /turn sound on/i }));
    expect(mocks.speak).not.toHaveBeenCalled();

    act(() =>
      mocks.listeners[0]!(
        snapshot([
          { id: "old", data: { status: "served", paidOnline: true, items: [] } },
          { id: "one", data: { status: "served", paidOnline: true, items: [] } },
          { id: "two", data: { status: "served", paidOnline: true, items: [] } },
        ]),
      ),
    );
    expect(mocks.speak).toHaveBeenCalledOnce();
    expect(mocks.speak.mock.calls[0]![0]).toMatchObject({
      text: "Online payment received for table T1.",
      lang: "en-NZ",
    });

    fireEvent.click(screen.getByRole("button", { name: /sound on/i }));
    act(() =>
      mocks.listeners[0]!(
        snapshot([
          { id: "old", data: { status: "served", paidOnline: true, items: [] } },
          { id: "one", data: { status: "served", paidOnline: true, items: [] } },
          { id: "two", data: { status: "served", paidOnline: true, items: [] } },
          { id: "three", data: { status: "served", paidOnline: true, items: [] } },
        ]),
      ),
    );
    expect(mocks.speak).toHaveBeenCalledOnce();
  });

  it("lets staff move a paid-online order still cooking when there is no open bill", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<LiveOrders />);
    act(() => {
      mocks.listeners[0]!(
        snapshot([{ id: "paid", data: { status: "preparing", paidOnline: true, items: [] } }]),
      );
      mocks.listeners[1]!(snapshot([]));
    });
    expect(screen.getByRole("heading", { name: "Kitchen" })).toBeInTheDocument();
    expect(screen.getByText("Move table to")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Move table to"), { target: { value: "t13" } });
    fireEvent.click(screen.getByRole("button", { name: "Change table" }));
    await waitFor(() =>
      expect(mocks.moveOrders).toHaveBeenCalledWith({
        data: { idToken: "token", fromId: "t1", toId: "t13" },
      }),
    );
    vi.restoreAllMocks();
  });
});
