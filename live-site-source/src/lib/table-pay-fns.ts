// Server functions for paying a table's bill online from the QR ordering page.
// Their bodies run only on the server; the browser gets small RPC stubs.
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { siteOrigin, verifyCaller } from "@/lib/server/services.server";
import {
  confirmTablePayment,
  moveTableOrders,
  startTablePayment,
  tableBill,
} from "@/lib/server/table-payments.server";
import { createManualOrder } from "@/lib/server/manual-orders.server";

const table = z.object({ tableId: z.string().min(1).max(60), key: z.string().min(8).max(60) });

export const getTableBill = createServerFn({ method: "POST" })
  .inputValidator(table)
  .handler(async ({ data }) => {
    const { lines, totalCents, tableName } = await tableBill(data.tableId, data.key);
    return { lines, totalCents, tableName };
  });

export const payTableBill = createServerFn({ method: "POST" })
  .inputValidator(table)
  .handler(async ({ data }) => ({
    url: await startTablePayment(data.tableId, data.key, siteOrigin(getRequest())),
  }));

export const confirmTableBill = createServerFn({ method: "POST" })
  .inputValidator(z.object({ sessionId: z.string().startsWith("cs_") }))
  .handler(({ data }) => confirmTablePayment(data.sessionId));

export const moveOrders = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      idToken: z.string().min(1),
      fromId: z
        .string()
        .min(1)
        .max(60)
        .refine((id) => !id.includes("/")),
      toId: z
        .string()
        .min(1)
        .max(60)
        .refine((id) => !id.includes("/")),
    }),
  )
  .handler(async ({ data }) =>
    moveTableOrders(await verifyCaller(data.idToken), data.fromId, data.toId),
  );

export const createStaffOrder = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      idToken: z.string().min(1),
      tableId: z
        .string()
        .min(1)
        .max(60)
        .refine((id) => !id.includes("/")),
      items: z
        .array(z.object({ id: z.string().min(1).max(100), qty: z.number().int().min(1).max(20) }))
        .min(1)
        .max(50)
        .refine((items) => new Set(items.map((item) => item.id)).size === items.length),
      note: z.string().max(300),
    }),
  )
  .handler(async ({ data }) => {
    const { idToken, ...input } = data;
    return createManualOrder(await verifyCaller(idToken), input);
  });
