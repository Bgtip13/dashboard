/* eslint-disable @typescript-eslint/no-explicit-any -- baris Supabase */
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
  const after = sales.filter((s) => s.customerId === i.customerId && s.productId === i.productId && s.date === i.orderDate);
  if (!after.length) return "Belum ada penjualan toko dan produk ini pada tanggal order di data Sync terakhir. Klik Sync; cek juga nama toko dan produk.";
  if (after.some((s) => !s.unit)) return "Satuan pada penjualan belum terbaca. Cek kolom Satuan lalu Sync.";
  const other = [...new Set(after.filter((s) => s.unit !== i.unit).map((s) => s.unit))];
  return other.length ? `Satuan penjualan ${other.join(", ")}, order ${i.unit}. Atur konversi atau Edit order.` : null;
}

/** Hanya order toko yang dicari, supaya tetap ringan walau datanya banyak. */
export const GET = (req: Request) => handle(async () => {
  const q = new URL(req.url).searchParams;
  if (q.has("pending") || q.has("semua")) {
    // hanya order, item, dan penjualan terkait: tanpa memuat seluruh produk
    const [orders, rows] = await Promise.all([all("orders"), all("order_items")]);
    // Cek Order: ambil juga penjualan toko pada tanggal ordernya, untuk baris "tambahan"
    const pasang = new Set(orders.filter((o) => o.status !== "CANCELLED").map((o) => `${o.customer_id}|${o.order_date}`));
    const tanggal = q.has("semua") ? [...new Set(orders.filter((o) => o.status !== "CANCELLED").map((o) => o.order_date))] : [];
    const jual: Record<string, any>[] = [];
    for (let n = 0; n < tanggal.length; n += 60)
      for (let from = 0; ; from += 1000) {
        const page = ok(await db().from("sales_source_rows").select("*").in("transaction_date", tanggal.slice(n, n + 60)).eq("active", true).order("id").range(from, from + 999));
        jual.push(...page.filter((r) => pasang.has(`${r.customer_id}|${r.transaction_date}`)));
        if (page.length < 1000) break;
      }
    const { results, luar } = compute([], [], [...(await salesFor(orders, rows)), ...jual], orders, rows);
    return { luar: q.has("semua") ? luar.filter((x) => pasang.has(`${x.customerId}|${x.date}`)) : undefined, orders, itemOrder: Object.fromEntries(rows.map((i) => [i.id, i.order_id])), rawItems: q.has("semua") ? rows : undefined, items: await beriEstimasi(q.has("semua") ? results : results.filter((i) => i.status !== "CANCELLED")) };
  }
  const tanggal = new URL(req.url).searchParams.get("tanggal");
  if (tanggal && /^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
    // semua penjualan tanggal itu, supaya yang tanpa order ikut terlihat
    const jual: Record<string, any>[] = [];
    for (let from = 0; ; from += 1000) {
      const page = ok(await db().from("sales_source_rows").select("*").eq("transaction_date", tanggal).eq("active", true).order("id").range(from, from + 999));
      jual.push(...page);
      if (page.length < 1000) break;
    }
    const orders = ok(await db().from("orders").select("*").eq("order_date", tanggal).neq("status", "CANCELLED"));
    const rows = orders.length ? await scan("order_items", "*", { order_id: orders.map((o) => o.id) }) : [];
    const { results, luar } = compute([], [], jual, orders, rows);
    // harga acuan diambil dari riwayat toko
    // riwayat hanya diambil untuk barang yang belum punya harga tersimpan
    const tanpa = rows.filter((x) => x.unit_price_snapshot == null);
    const lengkap = compute([], [], await salesFor(orders, tanpa), orders, rows).results;
    const harga = new Map(lengkap.map((i) => [i.id, i.price]));
    const items = await beriEstimasi(results.map((i) => ({ ...i, price: harga.get(i.id) ?? null })));
    const namaToko = Object.fromEntries(jual.map((r) => [r.customer_id, r.customer_name_raw]));
    return { items, luar, namaToko, orderOf: Object.fromEntries(rows.map((x) => [x.id, x.order_id])) };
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
