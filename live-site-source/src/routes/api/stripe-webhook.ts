// Stripe calls this after a payment succeeds or a checkout page expires.
// Set it up in Stripe → Developers → Webhooks with events
// checkout.session.completed and checkout.session.expired; put the signing secret in STRIPE_WEBHOOK_SECRET.
import { createFileRoute } from "@tanstack/react-router";
import { stripe } from "@/lib/server/services.server";
import { applyPaidSession, releaseExpiredSession } from "@/lib/server/reservations.server";
import { applyTablePayment, releaseExpiredTablePayment } from "@/lib/server/table-payments.server";
import { applyTakeawayPayment, releaseExpiredTakeawayPayment } from "@/lib/server/takeaway.server";

export const Route = createFileRoute("/api/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["STRIPE_WEBHOOK_SECRET"];
        const signature = request.headers.get("stripe-signature");
        if (!secret || !signature) return new Response("Webhook not configured", { status: 400 });

        let event;
        try {
          event = await stripe().webhooks.constructEventAsync(
            await request.text(),
            signature,
            secret,
          );
        } catch {
          return new Response("Bad signature", { status: 400 });
        }

        if (
          event.type === "checkout.session.completed" ||
          event.type === "checkout.session.async_payment_succeeded"
        ) {
          if (event.data.object.metadata?.["kind"] === "takeaway")
            await applyTakeawayPayment(event.data.object);
          // Table bills (QR ordering) carry metadata.kind = "table"; booking deposits carry a reservationId.
          if (event.data.object.metadata?.["kind"] === "table")
            await applyTablePayment(event.data.object);
          else if (event.data.object.metadata?.["kind"] !== "takeaway")
            await applyPaidSession(event.data.object);
        } else if (event.type === "checkout.session.expired") {
          if (event.data.object.metadata?.["kind"] === "takeaway")
            await releaseExpiredTakeawayPayment(event.data.object);
          else if (event.data.object.metadata?.["kind"] === "table")
            await releaseExpiredTablePayment(event.data.object);
          else await releaseExpiredSession(event.data.object);
        }
        return new Response("ok");
      },
    },
  },
});
