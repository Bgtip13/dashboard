import { db, handle, ok } from "@/lib/order/server";

export const POST = (req: Request) => handle(async (user) => {
  const b = await req.json();
  const ids: string[] = (b.itemIds ?? []).slice(0, 500);
  if (!ids.length) throw new Error("Tidak ada barang dipilih.");
  const alasan = String(b.alasan ?? "").trim().slice(0, 200) || null;
  const old = ok(await db().from("order_items").select("id, alasan").in("id", ids));
  ok(await db().from("order_items").update({ alasan }).in("id", ids).select("id"));
  ok(await db().from("audit_logs").insert({ entity_type: "order_items", entity_id: ids[0], action: "alasan", old_value: old, new_value: { alasan, ids }, user_id: user }).select("id"));
  return { alasan };
});
