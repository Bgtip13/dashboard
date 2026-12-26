import { after } from "next/server";
import { toSales } from "@/lib/order/compute";
import { priceAt } from "@/lib/order/engine";
import { persist } from "@/lib/order/persist";
import { all, convert, db, handle, ok, salesFor } from "@/lib/order/server";

type Line = { id?: string; productId: string | null; qty: number; unit: string | null; raw?: string };

export const POST = (req: Request) => handle(async (user) => {
  const b = await req.json();
  const audit = async (entity: string, id: string, action: string, old: unknown) =>
    ok(await db().from("audit_logs").insert({ entity_type: entity, entity_id: id, action, old_value: old, new_value: b, user_id: user }).select("id"));

  if (b.action === "removeMaster" && ["product_aliases", "customer_aliases", "product_unit_conversions"].includes(b.table)) {
    const old = ok(await db().from(b.table).delete().eq("id", b.id).select());
    await audit(b.table, b.id, "delete", old);
    await persist(user);
    return { id: b.id };
  }
  const order = ok(await db().from("orders").select("*").eq("id", b.orderId).single());
  const before = ok(await db().from("order_items").select("*").eq("order_id", order.id));
  // ubah tanggal saja: item tetap, harga dihitung ulang untuk tanggal baru
  if (b.action === "tanggal") Object.assign(b, { notes: order.notes, items: before.map((x) => ({ id: x.id, productId: x.product_id, qty: Number(x.ordered_qty), unit: x.original_unit })) });
  const customerId: string = b.customerId || order.customer_id;
  const gantiToko = customerId !== order.customer_id;
  if (b.action === "delete") {
    await audit("orders", order.id, "delete", { order, items: before });
    ok(await db().from("orders").delete().eq("id", order.id).select("id"));
  } else {
    const lines: Line[] = b.items ?? [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.orderDate) || !lines.length || lines.some((l) => (!l.productId && !l.raw && !before.some((x) => x.id === l.id && !x.product_id)) || !(l.qty > 0)))
      throw new Error("Tanggal, produk, dan kuantitas wajib diisi.");
    const [products, convs, rows] = await Promise.all([all("products"), all("product_unit_conversions"), salesFor([{ ...order, customer_id: customerId }], lines.map((l) => ({ order_id: order.id, product_id: l.productId ?? "" })))]);
    const { base, sales } = toSales(products, convs, rows);
    await audit("orders", order.id, "update", { order, items: before });
    ok(await db().from("orders").update({ customer_id: customerId, order_date: b.orderDate, notes: b.notes || null, updated_at: new Date().toISOString() }).eq("id", order.id).select("id"));
    for (const l of lines) {
      const old = before.find((x) => x.id === l.id);
      const c = convert(l.qty, l.unit, base.get(l.productId ?? "") ?? null, l.productId ?? "", convs);
      const values: Record<string, unknown> = { ...(l.raw ? { raw_product_name: l.raw } : {}), product_id: l.productId, ordered_qty: l.qty, original_unit: l.unit, base_unit: c?.unit ?? null, normalized_qty: c?.qty ?? null, conversion_factor_snapshot: c?.factor ?? null };
      // snapshot harga dipertahankan bila produk, satuan, dan tanggal tidak berubah
      if (!old || gantiToko || old.product_id !== l.productId || old.original_unit !== l.unit || order.order_date !== b.orderDate) {
        const p = c ? priceAt(sales, { customerId, productId: l.productId ?? "", orderDate: b.orderDate, unit: c.unit }) : null;
        Object.assign(values, { unit_price_snapshot: p?.price ?? null, price_effective_date: p?.date ?? null, price_source_id: p?.sources[0]?.id ?? null, price_status: p?.status ?? "UNIT_REVIEW", price_snapshot_at: p?.price != null ? new Date().toISOString() : null });
      }
      ok(await (old ? db().from("order_items").update(values).eq("id", old.id) : db().from("order_items").insert({ ...values, order_id: order.id, raw_product_name: l.raw || "(manual)" })).select("id"));
    }
    const removed = before.filter((x) => !lines.some((l) => l.id === x.id)).map((x) => x.id);
    if (removed.length) ok(await db().from("order_items").delete().in("id", removed).select("id"));
  }
  after(() => persist(user).catch((e) => console.error("Hitung ulang gagal", e)));
  return { id: order.id };
}, true);
