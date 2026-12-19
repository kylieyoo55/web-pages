import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { menuQuery, MENU_SECTIONS } from "@/lib/menu";
import { RESTAURANT } from "@/lib/auth";
import { Stars } from "@/components/site/Reviews";
import { DishBadges, SpiceMeter } from "@/components/site/DishBadges";
import { RESTAURANT_REVIEW_ID, approvedReviewsQuery, averageRating } from "@/lib/reviews";
import { homePhotosQuery } from "@/lib/site";

const HERO_IMG =
  "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=1200&q=80";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "K-Table — Korean Food for Every Mood | Highland Park, Auckland" },
      {
        name: "description",
        content:
          "Crispy Korean fried chicken, sizzling bulgogi and bubbling stews at 12 Cairngorm Dr, Highland Park. Book a table online.",
      },
      { property: "og:title", content: "K-Table — Korean Food for Every Mood" },
      {
        property: "og:description",
        content: "Authentic Korean dining in Highland Park, Auckland. Book a table online.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: HERO_IMG },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: HERO_IMG },
    ],
  }),
  component: Index,
});

// Size and position of the four floating hero photos (the photos themselves are set in Admin → Homepage).
// Sizes step up with the viewport: small on tablets, ~2x larger on wide desktops.
const FLOATER_LAYOUT = [
  { cls: "left-[3%] top-8 w-24 md:w-32 lg:w-48 xl:w-64 2xl:w-80", r: "-8deg" },
  { cls: "right-[4%] top-6 w-24 md:w-28 lg:w-44 xl:w-56 2xl:w-72", r: "10deg" },
  { cls: "left-[6%] bottom-6 w-24 md:w-28 lg:w-44 xl:w-56 2xl:w-72", r: "6deg" },
  { cls: "right-[5%] bottom-8 w-24 md:w-32 lg:w-48 xl:w-64 2xl:w-80", r: "-6deg" },
];

const FAQ: [string, string][] = [
  [
    "Do I need to book?",
    "Walk-ins are welcome, but booking guarantees a table. We have 15 tables of up to 4 guests, with 90-minute dining sessions.",
  ],
  [
    "Do you have vegetarian or gluten-free options?",
    "Yes — look for V (vegetarian option) and GF (gluten-free) tags on the menu. Let us know about allergies when you book.",
  ],
  [
    "How spicy is the food?",
    "Every dish is marked Mild, Medium or Spicy. Tteokbokki also comes in a creamy rosé version if you prefer less heat.",
  ],
  ["When is the lunch combo?", "Our K-Table Lunch Combo runs daily from 11:30 AM to 2:30 PM."],
  [
    "Is there parking?",
    "Yes, free parking is available at Highland Park shopping centre right next to us.",
  ],
];

function Index() {
  const { data: items = [] } = useQuery(menuQuery);
  const { data: allReviews = [] } = useQuery(approvedReviewsQuery);
  const { data: photos } = useQuery(homePhotosQuery);
  const guestReviews = allReviews.filter((r) => r.dishId === RESTAURANT_REVIEW_ID);
  const [cat, setCat] = useState(MENU_SECTIONS[1]!.key);
  const [offset, setOffset] = useState(0);
  const list = items.filter((i) => i.category === cat);
  const shown = list.slice(offset, offset + 4);
  // Chef's picks: dishes marked in Admin → Menu, else the original picks.
  const picked = items.filter((i) => i.featured);
  const featured = (
    picked.length
      ? picked
      : items.filter((i) => ["kfc-yangnyeom", "beef-bulgogi", "kimchi-jjigae"].includes(i.id))
  ).slice(0, 2);
  const feat =
    featured.length === 2
      ? featured
      : [...featured, ...items.slice(4).filter((i) => !featured.includes(i))].slice(0, 2);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden px-4 py-24 md:py-36 text-center">
        {photos?.hero.map((src, i) =>
          src ? (
            <img
              key={i}
              src={src}
              alt=""
              aria-hidden
              style={{ ["--r" as string]: FLOATER_LAYOUT[i]!.r }}
              className={`absolute aspect-square rounded-2xl object-cover shadow-pop animate-float hidden sm:block ${FLOATER_LAYOUT[i]!.cls}`}
            />
          ) : null,
        )}
        <p className="kicker text-muted-foreground">Good food · Good mood</p>
        <p className="kicker mt-6 inline-block rounded-full border border-primary px-3 py-1 text-primary">
          — Highland Park, Auckland —
        </p>
        <h1 className="mt-4 text-primary text-7xl sm:text-8xl md:text-[10rem]">Korean Food</h1>
        <p className="font-display text-primary text-3xl md:text-6xl">(for every mood)</p>
        <div className="mt-8 flex justify-center gap-3">
          <Button variant="pill" asChild>
            <Link to="/booking">Book a table</Link>
          </Button>
          <Button variant="pillOutline" asChild>
            <Link to="/menu">Explore menu</Link>
          </Button>
          <Button variant="pillOutline" asChild>
            <Link to="/takeaway" search={{ session_id: undefined, cancelled: false }}>
              Order takeaway
            </Link>
          </Button>
        </div>
      </section>

      {/* CATEGORY CAROUSEL */}
      <section className="mx-auto max-w-7xl px-4 pb-20">
        <p className="text-center text-sm text-muted-foreground">Craving something specific?</p>
        <div className="mt-4 flex flex-wrap justify-center gap-x-8 gap-y-2">
          {MENU_SECTIONS.filter((s) => items.some((i) => i.category === s.key)).map((s) => (
            <button
              key={s.key}
              onClick={() => {
                setCat(s.key);
                setOffset(0);
              }}
              className={`font-display text-2xl md:text-3xl transition-colors ${cat === s.key ? "text-primary" : "text-foreground/70 hover:text-foreground"}`}
            >
              {s.key.split(" ")[0]}
              <sup className="kicker ml-1 text-[0.55rem]">{s.num}</sup>
            </button>
          ))}
        </div>
        <div className="relative mt-10">
          {list.length > 4 && (
            <>
              <button
                aria-label="Previous"
                onClick={() => setOffset(Math.max(0, offset - 1))}
                className="absolute -left-2 top-1/3 z-10 grid size-10 place-items-center rounded-full bg-primary"
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Next"
                onClick={() => setOffset(Math.min(list.length - 4, offset + 1))}
                className="absolute -right-2 top-1/3 z-10 grid size-10 place-items-center rounded-full bg-primary"
              >
                <ChevronRight />
              </button>
            </>
          )}
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {shown.map((d) => (
              <div key={d.id} className="text-center">
                <div className="relative mx-auto aspect-square w-full max-w-56 overflow-hidden tilt-card bg-card">
                  <img
                    src={d.image}
                    alt={d.name}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                  <DishBadges dish={d} size="xs" className="absolute left-2 top-2" />
                </div>
                <h3 className="mt-5 text-lg md:text-xl">{d.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {d.price} · <SpiceMeter spice={d.spice} />
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <Button variant="pill" size="sm" asChild>
                    <Link to="/menu">View dish</Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED */}
      <section className="mx-auto max-w-6xl px-4 pb-24 text-center">
        <p className="kicker text-muted-foreground">Fresh from the kitchen</p>
        <p className="kicker mt-3 text-primary">— Chef's picks —</p>
        <h2 className="mt-2 text-6xl md:text-8xl text-primary">The Table</h2>
        <div className="mt-12 grid gap-10 md:grid-cols-2">
          {feat.map((d, i) => (
            <div key={d.id}>
              <div
                className={`overflow-hidden rounded-3xl shadow-pop ${i ? "rotate-2" : "-rotate-2"}`}
              >
                <img
                  src={d.image}
                  alt={d.name}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <p className="kicker mt-6 text-muted-foreground">{d.category}</p>
              <h3 className="mt-2 text-3xl">{d.name}</h3>
              <DishBadges dish={d} className="mt-2 justify-center" />
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{d.description}</p>
              <p className="mt-2 font-bold">{d.price}</p>
            </div>
          ))}
        </div>
        <Button variant="pill" className="mt-12" asChild>
          <Link to="/menu">See full menu</Link>
        </Button>
      </section>

      {/* MISSION */}
      <section className="bg-accent text-accent-foreground px-4 py-24 text-center">
        <p className="kicker">— Our —</p>
        <h2 className="mt-2 text-7xl md:text-9xl">Mission</h2>
        <p className="mx-auto mt-6 max-w-2xl text-lg font-medium">
          To share the warmth of a Korean family table — double-fried chicken, slow-simmered stews
          and house-aged kimchi — made fresh every day, in the heart of Highland Park.
        </p>
        <p className="kicker mt-6">Kylie Yoo, Founder of K-Table</p>
      </section>

      {/* RESERVATION INFO */}
      <section className="px-4 py-24">
        <div className="mx-auto grid max-w-5xl items-center gap-10 rounded-[2rem] bg-card p-8 md:grid-cols-[1fr_1.3fr_auto] md:p-12 shadow-pop">
          <div className="space-y-2">
            {["15 tables", "Up to 4 guests", "90-minute sessions", "Open 11 AM – 9 PM"].map(
              (t, i) => (
                <p
                  key={t}
                  className={`kicker rounded-full px-4 py-2 ${i === 0 ? "bg-secondary text-secondary-foreground" : "text-muted-foreground"}`}
                >
                  {t}
                </p>
              ),
            )}
          </div>
          <div className="space-y-4">
            <h3 className="text-3xl md:text-4xl normal-case">
              We're all about sharing — banchan, stews and big plates of chicken.
            </h3>
            <p className="text-sm text-muted-foreground">
              Reserve your table in under a minute. Sign in with Google or email, pick a time
              window, and we'll confirm your booking.
            </p>
            <Button variant="pill" asChild>
              <Link to="/booking">Reserve now</Link>
            </Button>
          </div>
          {photos?.reservation && (
            <img
              src={photos.reservation}
              alt="K-Table dish"
              loading="lazy"
              className="hidden md:block w-44 aspect-square object-cover tilt-card"
            />
          )}
        </div>
      </section>

      {/* REVIEWS */}
      <section className="mx-auto max-w-6xl px-4 pb-24 text-center">
        <p className="kicker text-primary">— What guests say —</p>
        <h2 className="mt-2 text-6xl md:text-8xl text-primary">Reviews</h2>
        {guestReviews.length > 0 && (
          <p className="mt-3 inline-flex items-center gap-2 font-bold">
            <Stars value={averageRating(guestReviews)} size={18} />{" "}
            {averageRating(guestReviews).toFixed(1)} · {guestReviews.length} review
            {guestReviews.length > 1 ? "s" : ""}
          </p>
        )}
        <div className="mt-8 grid gap-6 text-left md:grid-cols-3">
          {guestReviews.slice(0, 3).map((r) => (
            <div key={r.id} className="rounded-3xl bg-card p-6 shadow-pop">
              <Stars value={r.rating} />
              <p className="mt-3 line-clamp-5">“{r.comment}”</p>
              <p className="kicker mt-4 text-muted-foreground">{r.userName}</p>
            </div>
          ))}
        </div>
        {guestReviews.length === 0 && (
          <p className="mt-4 text-muted-foreground">Visited us? Be the first to leave a review.</p>
        )}
        <Button variant="pill" className="mt-8" asChild>
          <Link to="/reviews">Read & write reviews</Link>
        </Button>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-24 text-center">
        <p className="kicker text-primary">— Answers to your questions —</p>
        <h2 className="mt-2 text-7xl md:text-9xl text-primary">FAQ's</h2>
        <Accordion type="single" collapsible className="mt-10 space-y-3 text-left">
          {FAQ.map(([q, a]) => (
            <AccordionItem
              key={q}
              value={q}
              className="rounded-2xl border-2 border-border bg-card px-6"
            >
              <AccordionTrigger className="font-display text-lg uppercase hover:no-underline">
                {q}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* HAVE QUESTIONS */}
      <section className="px-4 pb-16 text-center">
        <p className="kicker">— Still —</p>
        <h2 className="mt-2 text-6xl md:text-8xl text-secondary">Have questions?</h2>
        <p className="mt-4 text-muted-foreground">We'd love to hear from you.</p>
        <Button variant="pill" className="mt-6" asChild>
          <a href={`mailto:${RESTAURANT.email}`}>Email us</a>
        </Button>
      </section>

      {/* LOCATOR */}
      <section id="visit" className="scroll-mt-20 px-4 pb-28">
        <div className="mx-auto max-w-4xl overflow-hidden rounded-t-[3rem] bg-secondary text-secondary-foreground shadow-pop">
          <div className="p-10 text-center">
            <p className="kicker">— Come hungry —</p>
            <h2 className="mt-2 text-6xl md:text-8xl">Find us</h2>
            <p className="mt-4 flex items-center justify-center gap-2 font-bold">
              <MapPin className="size-5" />
              {RESTAURANT.address}
            </p>
            <p className="mt-1 text-sm">{RESTAURANT.hours}</p>
            <Button variant="pillInk" className="mt-6" asChild>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(RESTAURANT.mapQuery)}`}
                target="_blank"
                rel="noreferrer"
              >
                Get directions
              </a>
            </Button>
          </div>
          <iframe
            title="K-Table location map"
            className="h-80 w-full border-0"
            loading="lazy"
            src={`https://www.google.com/maps?q=${encodeURIComponent(RESTAURANT.mapQuery)}&output=embed`}
          />
        </div>
      </section>
    </>
  );
}
