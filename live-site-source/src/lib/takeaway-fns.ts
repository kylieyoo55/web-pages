import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { siteOrigin } from "@/lib/server/services.server";
import { confirmTakeawayPayment, createTakeawayOrder } from "@/lib/server/takeaway.server";

const takeawayInput = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  phone: z.string().trim().min(5, "Enter a phone number.").max(30),
  email: z
    .string()
    .trim()
    .max(254)
    .refine(
      (value) => !value || z.email().safeParse(value).success,
      "Enter a valid email address.",
    ),
  note: z.string().max(300),
  payment: z.enum(["online", "pickup"]),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        qty: z.number().int().min(1).max(20),
      }),
    )
    .min(1, "Add at least one menu item.")
    .max(50),
});

export const placeTakeawayOrder = createServerFn({ method: "POST" })
  .inputValidator(takeawayInput)
  .handler(({ data }) => createTakeawayOrder(data, siteOrigin(getRequest())));

export const confirmTakeawayOrder = createServerFn({ method: "POST" })
  .inputValidator(z.object({ sessionId: z.string().startsWith("cs_") }))
  .handler(({ data }) => confirmTakeawayPayment(data.sessionId));
