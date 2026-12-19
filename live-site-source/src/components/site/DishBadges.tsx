import { ChefHat, Flame, Sparkles, ThumbsUp } from "lucide-react";
import { SPICE_LEVELS, spiceLevel, type MenuItem } from "@/lib/menu";

const BADGE_STYLE = {
  featured: { label: "Chef's pick", Icon: ChefHat, cls: "bg-primary text-primary-foreground" },
  newDish: { label: "New", Icon: Sparkles, cls: "bg-amber-300 text-ink" },
  popular: { label: "Popular", Icon: ThumbsUp, cls: "bg-secondary text-secondary-foreground" },
} as const;

/** Chef's pick / New / Popular labels for a dish. */
export function DishBadges({
  dish,
  className = "",
  size = "sm",
}: {
  dish: Pick<MenuItem, "featured" | "newDish" | "popular">;
  className?: string;
  size?: "sm" | "xs";
}) {
  const on = (Object.keys(BADGE_STYLE) as (keyof typeof BADGE_STYLE)[]).filter((k) => dish[k]);
  if (!on.length) return null;
  return (
    <span className={`flex flex-wrap gap-1.5 ${className}`}>
      {on.map((k) => {
        const { label, Icon, cls } = BADGE_STYLE[k];
        return (
          <span
            key={k}
            className={`inline-flex items-center gap-1 rounded-full font-bold uppercase tracking-wide shadow-sm ${cls} ${
              size === "xs" ? "px-2 py-0.5 text-[9px]" : "px-2.5 py-1 text-[10px]"
            }`}
          >
            <Icon className={size === "xs" ? "size-2.5" : "size-3"} />
            {label}
          </span>
        );
      })}
    </span>
  );
}

/** Chillies for the spice level (e.g. 🌶🌶 Medium). Older free-text values are shown as text. */
export function SpiceMeter({ spice, showLabel = true }: { spice: string; showLabel?: boolean }) {
  const level = spiceLevel(spice);
  if (level < 0) return <span>{spice}</span>;
  return (
    <span className="inline-flex items-center gap-1" title={SPICE_LEVELS[level]}>
      {level === 0 ? null : (
        <span className="inline-flex" aria-hidden>
          {Array.from({ length: 3 }, (_, i) => (
            <Flame
              key={i}
              className={`size-3.5 ${i < level ? "fill-primary text-primary" : "text-current opacity-25"}`}
            />
          ))}
        </span>
      )}
      {showLabel && <span>{SPICE_LEVELS[level]}</span>}
    </span>
  );
}
