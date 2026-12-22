import { matchName, norm, parseMessage, UNIT_LIST } from "@/lib/order/engine";
import { persist } from "@/lib/order/persist";
import { all, db, handle, ok } from "@/lib/order/server";

/** action: parse | alias | unit */
export const POST = (req: Request) => handle(async (user, admin) => {
  const b = await req.json();
  if (b.action === "lists") {
    const [products, customers] = await Promise.all([all("products"), all("customers")]);
    const ca = await all("customer_aliases");
    const [productAliases, conversions] = await Promise.all([all("product_aliases"), all("product_unit_conversions")]);
    const bad = ok(await db().from("sales_source_rows").select("id").eq("active", true).is("transaction_date", null).limit(1000));
    const orderToko = [...new Set((await all("orders")).map((o) => o.customer_id))];
    return { orderToko, badDates: bad.length, products, customers, productAliases, conversions, customerAliasRows: ca, customerAliases: Object.fromEntries(ca.filter((a) => a.active).map((a) => [a.normalized_alias, a.customer_id])) };
  }
  if (b.action === "parse") {
    const [products, aliases] = await Promise.all([all<{ id: string; name: string }>("products"), all("product_aliases")]);
    const map = Object.fromEntries(aliases.filter((a) => a.active).map((a) => [a.normalized_alias, a.product_id]));
    return parseMessage(String(b.message)).map((l) => ({ ...l, match: matchName(l.name, products, map) }));
  }
  if (!admin && !["alias", "customerAlias"].includes(b.action)) throw new Error("Hanya akun utama yang boleh.");
  let entity: string, id: string, old: unknown = null;
  if (b.action === "alias") {
    entity = "product_aliases";
    id = ok(await db().from(entity).upsert({ alias_name: b.alias, normalized_alias: norm(b.alias), product_id: b.productId, created_by: user, active: true }, { onConflict: "normalized_alias" }).select().single()).id;
  } else if (b.action === "unit" && UNIT_LIST.includes(b.unit)) {
    entity = "products"; id = b.productId;
    old = ok(await db().from(entity).select("base_unit").eq("id", id).single());
    ok(await db().from(entity).update({ base_unit: b.unit }).eq("id", id).select("id"));
  } else if (b.action === "conversion" && UNIT_LIST.includes(b.unit) && b.factor > 0) {
    entity = "product_unit_conversions";
    const p = ok(await db().from("products").select("base_unit").eq("id", b.productId).single());
    if (!p.base_unit) throw new Error("Isi satuan dasar produk dulu.");
    id = ok(await db().from(entity).upsert({ product_id: b.productId, source_unit: b.unit, base_unit: p.base_unit, conversion_factor: b.factor, active: true }, { onConflict: "product_id,source_unit" }).select().single()).id;
  } else if (b.action === "rowunit" && UNIT_LIST.includes(b.unit)) {
    entity = "sales_source_rows"; id = b.rowId;
    const row = ok(await db().from(entity).select("row_hash, confirmed_unit").eq("id", id).single());
    old = row;
    ok(await db().from(entity).update({ confirmed_unit: b.unit, confirmed_hash: row.row_hash }).eq("id", id).select("id"));
  } else if (b.action === "cancel" && b.reason?.trim()) {
    entity = "orders"; id = b.orderId;
    old = ok(await db().from(entity).select("status").eq("id", id).single());
    ok(await db().from(entity).update({ status: "CANCELLED", updated_at: new Date().toISOString() }).eq("id", id).select("id"));
  } else if (b.action === "customerAlias") {
    entity = "customer_aliases";
    id = ok(await db().from(entity).upsert({ alias_name: b.alias, normalized_alias: norm(b.alias), customer_id: b.customerId, created_by: user, active: true }, { onConflict: "normalized_alias" }).select().single()).id;
  } else if (b.action === "toggle" && ["product_aliases", "customer_aliases", "product_unit_conversions"].includes(b.table)) {
    entity = b.table; id = b.id;
    ok(await db().from(b.table).update({ active: !!b.active }).eq("id", id).select("id"));
  } else if (b.action === "bulkUnit" && UNIT_LIST.includes(b.unit)) {
    // hanya mengisi yang kosong; produk satuan campur (wetfood) tidak disentuh
    const done = ok(await db().from("products").update({ base_unit: b.unit }).is("base_unit", null).eq("mixed_unit", false).select("id").limit(5000));
    entity = "products"; id = "bulk"; old = { jumlah: done.length };
  } else throw new Error("Aksi tidak dikenal.");
  ok(await db().from("audit_logs").insert({ entity_type: entity, entity_id: id, action: b.action, old_value: old, new_value: b, user_id: user }).select("id"));
  // alias tidak mengubah alokasi, jadi tidak perlu hitung ulang
  if (admin && !["alias", "customerAlias"].includes(b.action)) await persist(user);
  return { id };
});

/** 100 transaksi terbaru yang satuannya belum diketahui (disaring di database). */
export const GET = () => handle(async () => {
  const rows = ok(await db().from("sales_source_rows").select("*, products!inner(base_unit, mixed_unit)")
    .eq("active", true).is("original_unit", null).is("confirmed_unit", null)
    .or("base_unit.is.null,mixed_unit.eq.true", { referencedTable: "products" })
    .order("transaction_date", { ascending: false, nullsFirst: false }).limit(100));
  return rows.map((r) => ({
    rowId: r.id, productId: r.product_id, date: r.transaction_date, customer: r.customer_name_raw, product: r.product_name_raw,
    qty: Number(r.quantity), amount: Number(r.sales_amount),
    // bantuan untuk admin: nilai per 1 kuantitas, bukan penentu satuan
    perQty: Number(r.quantity) > 0 ? Math.round(Number(r.sales_amount) / Number(r.quantity)) : null,
  }));
});
