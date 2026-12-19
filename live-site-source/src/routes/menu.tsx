import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { DishReviews } from "@/components/site/Reviews";
import { DishBadges, SpiceMeter } from "@/components/site/DishBadges";
import { DIETARY_TAGS, menuQuery, MENU_SECTIONS } from "@/lib/menu";
import { approvedReviewsQuery } from "@/lib/reviews";

export const Route = createFileRoute("/menu")({
  head: () => ({
    meta: [
      { title: "Menu — K-Table Korean Food" },
      {
        name: "description",
        content: "Korean fried chicken, bulgogi, stews and drinks at K-Table.",
      },
      { property: "og:title", content: "Menu — K-Table" },
      { property: "og:description", content: "Full K-Table menu." },
    ],
  }),
  component: Menu,
});

function Menu() {
  const { data = [] } = useQuery(menuQuery);
  const { data: reviews = [] } = useQuery(approvedReviewsQuery);
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <h1 className="text-center text-7xl md:text-9xl text-primary">The Menu</h1>
      {MENU_SECTIONS.filter((s) => data.some((d) => d.category === s.key)).map((s) => (
        <div key={s.key} className="mt-16">
          <h2 className="text-4xl">
            <span className="kicker mr-3 text-primary">{s.num}</span>
            {s.title}
          </h2>
          {"note" in s && <p className="mt-1 text-sm text-muted-foreground">{s.note}</p>}
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data
              .filter((d) => d.category === s.key)
              .map((d) => (
                <div key={d.id} className="overflow-hidden rounded-3xl bg-card shadow-pop">
                  <div className="relative">
                    {d.image ? (
                      <img
                        src={d.image}
                        alt={d.name}
                        loading="lazy"
                        className={`aspect-[4/3] w-full object-cover ${d.soldOut ? "grayscale" : ""}`}
                      />
                    ) : (
                      <div className="aspect-[4/3] w-full bg-muted" />
                    )}
                    <DishBadges dish={d} className="absolute bottom-3 left-3" />
                    {d.soldOut && (
                      <span className="kicker absolute left-4 top-4 rounded-full bg-ink px-3 py-1 text-cream">
                        Sold out today
                      </span>
                    )}
                  </div>
                  <div className="p-5">
                    <h3 className="text-xl">{d.name}</h3>
                    <p className="mt-1 text-sm font-bold text-primary">
                      {d.price} · <SpiceMeter spice={d.spice} />
                    </p>
                    {d.dietary.length > 0 && (
                      <p className="mt-2 flex flex-wrap gap-1">
                        {d.dietary.map((t) => (
                          <span
                            key={t}
                            title={DIETARY_TAGS.find((x) => x.key === t)?.label}
                            className="rounded-full border border-border px-2 py-0.5 text-[10px] font-bold"
                          >
                            {DIETARY_TAGS.find((x) => x.key === t)?.label ?? t}
                          </span>
                        ))}
                      </p>
                    )}
                    <p className="mt-2 text-sm text-muted-foreground">{d.description}</p>
                    <DishReviews dish={d} reviews={reviews.filter((r) => r.dishId === d.id)} />
                  </div>
                </div>
              ))}
          </div>
        </div>
      ))}
    </section>
  );
}
