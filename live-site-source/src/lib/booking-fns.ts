// Server functions the booking pages call. Their bodies run only on the server;
// the browser gets small RPC stubs, so the .server imports below never ship to it.
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { MAX_GUESTS, SLOTS } from "@/lib/booking";
import { siteOrigin, verifyCaller } from "@/lib/server/services.server";
import {
  availability,
  cancelReservation,
  confirmFromSession,
  startBooking,
} from "@/lib/server/reservations.server";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const slot = z
  .number()
  .int()
  .refine((m) => SLOTS.includes(m), "Pick one of the listed times.");
const guests = z.number().int().min(1).max(MAX_GUESTS);

export const getAvailability = createServerFn({ method: "POST" })
  .inputValidator(z.object({ date, startMins: slot, guests }))
  .handler(({ data }) => availability(data.date, data.startMins, data.guests));

export const createBooking = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      idToken: z.string().min(1),
      date,
      startMins: slot,
      guests,
      tableId: z.string().min(1),
      guestName: z.string().trim().min(1, "Please enter your name.").max(80),
      phone: z.string().trim().max(30),
      notes: z.string().trim().max(500),
    }),
  )
  .handler(async ({ data }) => {
    const { idToken, ...input } = data;
    const caller = await verifyCaller(idToken);
    const url = await startBooking(caller, input, siteOrigin(getRequest()));
    return { url };
  });

export const confirmBooking = createServerFn({ method: "POST" })
  .inputValidator(z.object({ sessionId: z.string().startsWith("cs_") }))
  .handler(({ data }) => confirmFromSession(data.sessionId));

export const cancelBooking = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ idToken: z.string().min(1), id: z.string().min(1), refund: z.boolean() }),
  )
  .handler(async ({ data }) =>
    cancelReservation(await verifyCaller(data.idToken), data.id, data.refund),
  );
