import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ReviewForm, ReviewList, Stars } from "@/components/site/Reviews";
import { RESTAURANT_REVIEW_ID, approvedReviewsQuery, averageRating } from "@/lib/reviews";

export const Route = createFileRoute("/reviews")({
  head: () => ({
    meta: [
      { title: "Reviews — K-Table Korean Food" },
      {
        name: "description",
        content: "What guests say about K-Table in Highland Park, Auckland. Share your own visit.",
      },
      { property: "og:title", content: "Reviews — K-Table" },
      { property: "og:description", content: "Guest reviews of K-Table Korean Food." },
    ],
  }),
  component: ReviewsPage,
});

function ReviewsPage() {
  const { data = [], isLoading } = useQuery(approvedReviewsQuery);
  const reviews = data.filter((r) => r.dishId === RESTAURANT_REVIEW_ID);
  const avg = averageRating(reviews);
  const counts = [5, 4, 3, 2, 1].map((n) => ({
    n,
    count: reviews.filter((r) => r.rating === n).length,
  }));

  return (
    <section className="mx-auto max-w-3xl px-4 py-20">
      <p className="kicker text-center text-primary">— What guests say —</p>
      <h1 className="mt-2 text-center text-7xl md:text-9xl text-primary">Reviews</h1>

      <div className="mt-10 grid gap-6 rounded-3xl bg-card p-6 shadow-pop sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="text-center">
          <p className="font-display text-6xl">{reviews.length ? avg.toFixed(1) : "–"}</p>
          <Stars value={avg} size={20} />
          <p className="mt-1 text-sm text-muted-foreground">
            {reviews.length} review{reviews.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="space-y-1">
          {counts.map(({ n, count }) => (
            <div key={n} className="flex items-center gap-3 text-sm">
              <span className="w-4 text-right font-bold">{n}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary"
                  style={{ width: reviews.length ? `${(count / reviews.length) * 100}%` : 0 }}
                />
              </div>
              <span className="w-6 text-muted-foreground">{count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8">
        <ReviewForm
          targetId={RESTAURANT_REVIEW_ID}
          redirect="/reviews"
          placeholder="Tell us about your visit — food, service, atmosphere…"
        />
      </div>

      <div className="mt-10">
        {isLoading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : (
          <ReviewList
            reviews={reviews}
            empty="No reviews yet — be the first to share your visit."
          />
        )}
      </div>
    </section>
  );
}
