import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const observer = vi.hoisted(() => ({ notify: (_visible: boolean) => {} }));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({
    options,
    useSearch: () => ({}),
  }),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({
    data: [
      {
        id: "bibimbap",
        name: "Bibimbap",
        description: "Rice bowl",
        category: "Mains",
        position: 0,
        price: "$20 NZD",
        soldOut: false,
      },
      {
        id: "tea",
        name: "Tea",
        description: "Hot tea",
        category: "Drinks",
        position: 0,
        price: "$4 NZD",
        soldOut: false,
      },
    ],
  }),
}));

vi.mock("@/lib/menu", () => ({
  menuQuery: {},
  MENU_SECTIONS: [{ key: "Mains" }, { key: "Drinks" }],
}));

vi.mock("@/lib/takeaway-fns", () => ({
  confirmTakeawayOrder: vi.fn(),
  placeTakeawayOrder: vi.fn(),
}));

import { Route } from "@/routes/takeaway";

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        observer.notify = (visible) => callback([{ isIntersecting: visible }]);
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("takeaway mobile order summary", () => {
  it("shows a link with the current quantity and total, and hides it when the cart is empty", () => {
    const Component = Route.options.component!;
    render(<Component />);

    expect(screen.queryByRole("link", { name: /view order/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    expect(screen.getByRole("link", { name: /view order \(1 item\).*20\.00/i })).toHaveAttribute(
      "href",
      "#takeaway-order",
    );

    fireEvent.click(screen.getByRole("button", { name: /add one bibimbap/i }));
    expect(
      screen.getByRole("link", { name: /view order \(2 items\).*40\.00/i }),
    ).toBeInTheDocument();
    act(() => observer.notify(true));
    expect(screen.queryByRole("link", { name: /view order/i })).not.toBeInTheDocument();
    act(() => observer.notify(false));
    expect(screen.getByRole("link", { name: /view order/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /remove one bibimbap/i }));
    fireEvent.click(screen.getByRole("button", { name: /remove one bibimbap/i }));
    expect(screen.queryByRole("link", { name: /view order/i })).not.toBeInTheDocument();
  });

  it("switches menu categories using the dropdown", () => {
    const Component = Route.options.component!;
    render(<Component />);

    fireEvent.change(screen.getByRole("combobox", { name: /menu category/i }), {
      target: { value: "Drinks" },
    });
    expect(screen.getByRole("heading", { name: "Tea" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Bibimbap" })).not.toBeInTheDocument();
  });
});
