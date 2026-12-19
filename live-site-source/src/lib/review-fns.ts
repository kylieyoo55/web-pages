// Reviews are saved by the server so it can notify staff on Discord.
// The browser gets a small RPC stub; the .server imports never ship to it.
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { MENU_SEED } from "@/lib/menu-seed";
import { RESTAURANT_REVIEW_ID } from "@/lib/reviews";
import { notifyDiscord } from "@/lib/server/discord.server";
import { adminDb, siteOrigin, verifyCaller } from "@/lib/server/services.server";

export const sendReview = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      idToken: z.string().min(1),
      dishId: z.string().min(1).max(100),
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().min(1, "Please write a comment.").max(1000),
    }),
  )
  .handler(async ({ data }) => {
    const caller = await verifyCaller(data.idToken);
    const db = adminDb();

    let target = "K-Table (restaurant)";
    if (data.dishId !== RESTAURANT_REVIEW_ID) {
      const dish = await db.collection("menu_items").doc(data.dishId).get();
      const name = dish.exists
        ? (dish.get("name") as string)
        : MENU_SEED.find((m) => m.id === data.dishId)?.name;
      if (!name) throw new Error("That dish is no longer on the menu.");
      target = name;
    }

    const userName = (caller.name || caller.email.split("@")[0] || "Guest").slice(0, 80);
    await db.collection("reviews").add({
      userId: caller.uid,
      userName,
      dishId: data.dishId,
      rating: data.rating,
      comment: data.comment,
      status: "pending",
      createdAt: Date.now(),
    });

    await notifyDiscord(
      `📝 New review waiting for approval — ${"★".repeat(data.rating)}${"☆".repeat(5 - data.rating)}`,
      [
        { name: "For", value: target, inline: true },
        { name: "By", value: `${userName} (${caller.email})`, inline: true },
        { name: "Comment", value: data.comment },
      ],
      0xf5a623,
      `${siteOrigin(getRequest())}/admin`,
    );
    return { ok: true };
  });
