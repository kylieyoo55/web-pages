import { queryOptions } from "@tanstack/react-query";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";

/** Reviews of the restaurant as a whole use this in place of a dish id. */
export const RESTAURANT_REVIEW_ID = "_restaurant";

export type ReviewStatus = "pending" | "approved" | "rejected";
export type Review = {
  id: string;
  userId: string;
  userName: string;
  dishId: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  createdAt: number;
};

const toReviews = (snap: Awaited<ReturnType<typeof getDocs>>) =>
  snap.docs
    .map((d) => ({ ...(d.data() as Omit<Review, "id">), id: d.id }))
    .sort((a, b) => b.createdAt - a.createdAt);

/** Every approved review, for star averages and the review lists on the menu. */
export const approvedReviewsQuery = queryOptions({
  queryKey: ["reviews", "approved"],
  queryFn: async (): Promise<Review[]> => {
    if (!isFirebaseConfigured) return [];
    return toReviews(
      await getDocs(query(collection(db(), "reviews"), where("status", "==", "approved"))),
    );
  },
});

/** The signed-in guest's own reviews, so they can see ones still waiting for approval. */
export const myReviewsQuery = (uid: string | undefined) =>
  queryOptions({
    queryKey: ["reviews", "mine", uid],
    enabled: !!uid,
    queryFn: async (): Promise<Review[]> =>
      toReviews(await getDocs(query(collection(db(), "reviews"), where("userId", "==", uid)))),
  });

// New reviews are saved through sendReview in review-fns.ts (it also notifies staff on Discord).

export const averageRating = (reviews: Review[]) =>
  reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

export function ratingSummary(reviews: Review[]) {
  const by = new Map<string, { count: number; avg: number }>();
  for (const r of reviews) {
    const s = by.get(r.dishId) ?? { count: 0, avg: 0 };
    s.avg = (s.avg * s.count + r.rating) / (s.count + 1);
    s.count++;
    by.set(r.dishId, s);
  }
  return by;
}
