import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import type { MenuItem } from "@/lib/menu";
import { averageRating, myReviewsQuery, type Review } from "@/lib/reviews";
import { sendReview } from "@/lib/review-fns";

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          className={
            i <= Math.round(value) ? "fill-primary text-primary" : "text-muted-foreground/40"
          }
        />
      ))}
    </span>
  );
}

export function ReviewList({
  reviews,
  empty = "No reviews yet.",
}: {
  reviews: Review[];
  empty?: string;
}) {
  return (
    <div className="space-y-4">
      {reviews.length === 0 && <p className="text-sm text-muted-foreground">{empty}</p>}
      {reviews.map((r) => (
        <div key={r.id} className="border-b pb-3 last:border-0">
          <div className="flex items-center justify-between">
            <span className="font-bold">{r.userName}</span>
            <Stars value={r.rating} />
          </div>
          <p className="mt-1 whitespace-pre-line text-sm">{r.comment}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {new Date(r.createdAt).toLocaleDateString("en-NZ")}
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * Sign-in prompt or a star + comment form. `targetId` is a dish id, or
 * RESTAURANT_REVIEW_ID for a review of the restaurant itself.
 */
export function ReviewForm({
  targetId,
  redirect,
  placeholder = "How was it?",
}: {
  targetId: string;
  redirect: string;
  placeholder?: string;
}) {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const mine = useQuery(myReviewsQuery(user?.uid));
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const myPending = (mine.data ?? []).filter(
    (r) => r.dishId === targetId && r.status === "pending",
  );

  const send = useMutation({
    mutationFn: async () =>
      sendReview({
        data: {
          idToken: await user!.getIdToken(),
          dishId: targetId,
          rating,
          comment: comment.trim(),
        },
      }),
    onSuccess: () => {
      toast.success("Thanks! Your review will appear once it's approved.");
      setComment("");
      setRating(5);
      qc.invalidateQueries({ queryKey: ["reviews", "mine"] });
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Couldn't send your review. Please try again."),
  });

  return (
    <div className="rounded-2xl bg-muted p-4">
      {loading ? null : !user ? (
        <p className="text-sm">
          <Link to="/auth" search={{ redirect }} className="font-bold text-primary underline">
            Sign in
          </Link>{" "}
          to write a review.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate();
          }}
          className="space-y-3"
        >
          <p className="font-bold">Write a review</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <button type="button" key={i} onClick={() => setRating(i)} aria-label={`${i} stars`}>
                <Star
                  size={24}
                  className={i <= rating ? "fill-primary text-primary" : "text-muted-foreground/50"}
                />
              </button>
            ))}
          </div>
          <Textarea
            required
            maxLength={1000}
            placeholder={placeholder}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <Button variant="pill" type="submit" disabled={send.isPending || !comment.trim()}>
            {send.isPending ? "Sending…" : "Submit review"}
          </Button>
          {myPending.length > 0 && (
            <p className="text-xs text-muted-foreground">
              You have {myPending.length} review{myPending.length > 1 ? "s" : ""} waiting for
              approval.
            </p>
          )}
        </form>
      )}
    </div>
  );
}

export function DishReviews({ dish, reviews }: { dish: MenuItem; reviews: Review[] }) {
  const avg = averageRating(reviews);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button className="mt-3 inline-flex items-center gap-2 text-sm font-bold hover:text-primary">
          {reviews.length ? (
            <>
              <Stars value={avg} /> {avg.toFixed(1)} ({reviews.length})
            </>
          ) : (
            "Be the first to review"
          )}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{dish.name}</DialogTitle>
        </DialogHeader>
        <ReviewList reviews={reviews} />
        <div className="mt-2">
          <ReviewForm targetId={dish.id} redirect="/menu" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
