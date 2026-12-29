import { after } from "next/server";
import { persist } from "@/lib/order/persist";
import { db, handle, ok } from "@/lib/order/server";

/** Batalkan (atau aktifkan lagi) satu baris barang. Record tetap tersimpan. */
export const POST = (req: Request) => handle(async (user) => {
  const b: { itemId: string; batal: boolean } = await req.json();
  const old = ok(await db().from("order_items").select("*").eq("id", b.itemId).single());
  // status aktif sementara; hitung ulang di bawah menetapkan status sebenarnya
  const status = b.batal ? "CANCELLED" : old.product_id ? "UNIT_REVIEW" : "PRODUCT_REVIEW";
  ok(await db().from("order_items").update({ status }).eq("id", old.id).select("id"));
  ok(await db().from("audit_logs").insert({ entity_type: "order_items", entity_id: old.id, action: b.batal ? "batal" : "aktifkan", old_value: old, new_value: b, user_id: user }).select("id"));
  after(() => persist(user).catch((e) => console.error("Hitung ulang gagal", e)));
  return { id: old.id };
}, true);
