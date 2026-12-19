import type { ServiceCallType } from "@/lib/table-orders";

export function ServiceCallIcon({ type, emoji }: { type: ServiceCallType; emoji: string }) {
  return type === "napkins" ? (
    <img src="/napkin.svg" alt="" className="inline-block size-8" />
  ) : (
    emoji
  );
}
