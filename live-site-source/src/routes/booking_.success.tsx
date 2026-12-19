import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { confirmBooking } from "@/lib/booking-fns";
import { formatTime } from "@/lib/menu";

// Stripe sends the guest here after paying. We ask Stripe directly whether the payment
// went through, so this works even before the webhook is set up.
export const Route = createFileRoute("/booking_/success")({
  validateSearch: z.object({ session_id: z.string().optional() }),
  head: () => ({
    meta: [{ title: "Booking confirmed — K-Table" }, { name: "robots", content: "noindex" }],
  }),
  component: Success,
});

function Success() {
  const { session_id } = Route.useSearch();
  const q = useQuery({
    queryKey: ["confirm", session_id],
    enabled: !!session_id,
    retry: 3,
    retryDelay: 2000,
    queryFn: () => confirmBooking({ data: { sessionId: session_id! } }),
  });

  return (
    <section className="mx-auto max-w-lg px-4 py-24 text-center">
      {q.isPending && session_id ? (
        <p className="text-muted-foreground">Confirming your payment…</p>
      ) : q.data ? (
        <>
          <h1 className="text-6xl text-primary">You're booked!</h1>
          <div className="mt-8 rounded-3xl bg-card p-6 text-left shadow-pop">
            <p className="kicker text-primary">Reference {q.data.refCode}</p>
            <p className="mt-2 text-xl font-bold">
              {q.data.date} at {formatTime(q.data.startMins)}
            </p>
            <p>
              {q.data.tableName} · {q.data.guests} {q.data.guests === 1 ? "guest" : "guests"}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Deposit paid: {q.data.deposit}. A receipt is on its way from Stripe.
            </p>
          </div>
        </>
      ) : (
        <>
          <h1 className="text-5xl text-primary">Hmm…</h1>
          <p className="mt-4 text-muted-foreground">
            {q.error instanceof Error ? q.error.message : "We couldn't find this payment."}
          </p>
        </>
      )}
      <Button variant="pill" className="mt-8" asChild>
        <Link to="/booking">My reservations</Link>
      </Button>
    </section>
  );
}
