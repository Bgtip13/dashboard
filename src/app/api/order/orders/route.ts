import { after } from "next/server";
import { beriEstimasi } from "@/lib/order/estimasi";
import { compute, toSales } from "@/lib/order/compute";
import { priceAt, type Item, type Sale } from "@/lib/order/engine";
import { persist } from "@/lib/order/persist";
import { all, convert, db, handle, ok, salesFor, scan } from "@/lib/order/server";

/** Rekonsiliasi dihitung saat dibaca: selalu konsisten, tanpa alokasi ganda. */
/** Penjelasan singkat mengapa item belum terpenuhi. */
function reason(i: Item & { pending: number; status: string }, sales: Sale[]) {
  if (i.status === "CANCELLED" || i.pending <= 0) return null;
  if (!i.unit) return "Order belum punya satuan. Klik Edit lalu pilih satuan.";
  const after = sales.filter((s) => s.customerId === i.customerId && s.productId === i.productId && s.date >= i.orderDate);
  if (!after.length) return "Belum ada penjualan toko dan produk ini sejak tanggal order pada data Sync terakhir. Klik Sync; cek juga nama toko dan produk.";
  if (after.some((s) => !s.unit)) return "Satuan pada penjualan belum terbaca. Cek kolom Satuan lalu Sync.";
  const other = [...new Set(after.filter((s) => s.unit !== i.unit).map((s) => s.unit))];
  return other.length ? `Satuan penjualan ${other.join(", ")}, order ${i.unit}. Atur konversi atau Edit order.` : null;
}

/** Hanya order toko yang dicari, supaya tetap ringan walau datanya banyak. */
export const GET = (req: Request) => handle(async () => {
  if (new URL(req.url).searchParams.has("pending")) {
    // hanya order, item, dan penjualan terkait: tanpa memuat seluruh produk
    const [orders, rows] = await Promise.all([all("orders"), all("order_items")]);
    const { results } = compute([], [], await salesFor(orders, rows), orders, rows);
    return { orders, itemOrder: Object.fromEntries(rows.map((i) => [i.id, i.order_id])), items: await beriEstimasi(results.filter((i) => i.status !== "CANCELLED")) };
  }
  const tanggal = new URL(req.url).searchParams.get("tanggal");
  if (tanggal && /^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
    const hari = ok(await db().from("orders").select("customer_id").eq("order_date", tanggal));
    if (!hari.length) return { items: [] };
    // order lama toko yang sama ikut dihitung karena mengambil penjualan lebih dulu (FIFO)
    const orders = await scan("orders", "*", { customer_id: [...new Set(hari.map((o) => o.customer_id as string))] });
    const rows = await scan("order_items", "*", { order_id: orders.map((o) => o.id) });
    const { results } = compute([], [], await salesFor(orders, rows), orders, rows);
    const ids = new Set(orders.filter((o) => o.order_date === tanggal && o.status !== "CANCELLED").map((o) => o.id));
    const punya = new Set(rows.filter((x) => ids.has(x.order_id)).map((x) => x.id));
    return { items: await beriEstimasi(results.filter((i) => punya.has(i.id))), orderOf: Object.fromEntries(rows.map((x) => [x.id, x.order_id])) };
  }
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const orders = id ? ok(await db().from("orders").select("*").eq("customer_id", id).order("order_date", { ascending: false }).limit(200)) : [];
  const rows = orders.length ? await scan("order_items", "*", { order_id: orders.map((o) => o.id) }) : [];
  const { sales, results, allocations } = compute([], [], await salesFor(orders, rows), orders, rows);
  return { orders, rawItems: rows, itemOrder: Object.fromEntries(rows.map((r) => [r.id, r.order_id])), items: (await beriEstimasi(results)).map((i) => ({ ...i, reason: reason(i, sales) })), allocations };
});

export const POST = (req: Request) => handle(async (user) => {
  const b = await req.json();
  const items: { productId: string | null; rawName: string; qty: number; unit: string | null }[] = b.items ?? [];
  if (!b.customerId || !/^\d{4}-\d{2}-\d{2}$/.test(b.orderDate) || !b.rawMessage || !items.length || items.some((i) => (!i.productId && !i.rawName) || !(i.qty > 0)))
    throw new Error("Toko, tanggal, pesan, dan item (produk + kuantitas) wajib diisi.");
  const [products, convs, salesRows] = await Promise.all([all("products"), all("product_unit_conversions"), salesFor([{ id: "baru", customer_id: b.customerId }], items.map((i) => ({ order_id: "baru", product_id: i.productId })))]);
  const { base, sales } = toSales(products, convs, salesRows);
  const order = ok(await db().from("orders").insert({ customer_id: b.customerId, order_date: b.orderDate, raw_message: b.rawMessage, notes: b.notes ?? null, created_by: user }).select().single());
  const res = await db().from("order_items").insert(items.map((i) => {
    const c = convert(i.qty, i.unit, base.get(i.productId ?? "") ?? null, i.productId ?? "", convs);
    const p = c ? priceAt(sales, { customerId: b.customerId, productId: i.productId ?? "", orderDate: b.orderDate, unit: c.unit }) : null;
    return { order_id: order.id, product_id: i.productId, raw_product_name: i.rawName, ordered_qty: i.qty, original_unit: i.unit, base_unit: c?.unit ?? null, normalized_qty: c?.qty ?? null, conversion_factor_snapshot: c?.factor ?? null, unit_price_snapshot: p?.price ?? null, price_effective_date: p?.date ?? null, price_source_id: p?.sources[0]?.id ?? null, price_status: p?.status ?? "UNIT_REVIEW", price_snapshot_at: p?.price != null ? new Date().toISOString() : null };
  }));
  if (res.error) { await db().from("orders").delete().eq("id", order.id); throw new Error(res.error.message); }
  after(() => persist(user).catch((e) => console.error("Hitung ulang gagal", e)));
  return order;
});
