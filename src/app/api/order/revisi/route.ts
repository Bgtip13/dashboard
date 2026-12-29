import { after } from "next/server";
import { compute } from "@/lib/order/compute";
import { persist } from "@/lib/order/persist";
import { all, db, handle, ok, scan } from "@/lib/order/server";

/** Item mix (belum punya produk) beserta penjualan toko itu yang bisa dipilih. */
export const GET = (req: Request) => handle(async () => {
  if (new URL(req.url).searchParams.has("hitung")) {
    const x = ok(await db().from("order_items").select("order_id, orders!inner(status)").is("product_id", null).neq("orders.status", "CANCELLED").or("status.is.null,status.neq.CANCELLED").limit(1000));
    return { barang: x.length, order: new Set(x.map((i) => i.order_id)).size };
  }
  const mix = ok(await db().from("order_items").select("*, orders!inner(id, order_number, order_date, status, customer_id, raw_message)").is("product_id", null).neq("orders.status", "CANCELLED").or("status.is.null,status.neq.CANCELLED").limit(100));
  if (!mix.length) return { items: [] };
  const ids = [...new Set(mix.map((m) => m.orders.customer_id as string))];
  const names = new Map((await all("products")).map((p) => [p.id, p.name as string]));
  const orders = await scan("orders", "*", { customer_id: ids });
  const rows = await scan("order_items", "*", { order_id: orders.map((o) => o.id) });
  const since = mix.map((m) => m.orders.order_date as string).sort()[0];
  const sales = ok(await db().from("sales_source_rows").select("*").in("customer_id", ids).eq("active", true).gte("transaction_date", since).gt("quantity", 0).order("transaction_date").limit(1000));
  // kuantitas yang sudah dipakai order lain tidak ditawarkan lagi
  const terpakai = new Map<string, number>();
  for (const a of compute([], [], sales, orders, rows).allocations) terpakai.set(a.saleId, (terpakai.get(a.saleId) ?? 0) + a.qty);
  return {
    items: mix.map((m) => ({
      id: m.id, label: m.raw_product_name, qty: Number(m.ordered_qty), order: m.orders,
      sales: sales.filter((s) => s.customer_id === m.orders.customer_id && s.transaction_date === m.orders.order_date && s.product_id)
        .map((s) => ({ id: s.id, productId: s.product_id, date: s.transaction_date, name: names.get(s.product_id) ?? s.product_name_raw, sisa: Number(s.quantity) - (terpakai.get(s.id) ?? 0) }))
        .filter((s) => s.sisa > 0),
    })),
  };
});

export const POST = (req: Request) => handle(async (user) => {
  const b: { itemId: string; picks: { saleId?: string; productId: string; qty: number }[]; sisakan: boolean } = await req.json();
  const item = ok(await db().from("order_items").select("*").eq("id", b.itemId).is("product_id", null).single());
  const picks = (b.picks ?? []).filter((p) => p.qty > 0);
  if (!picks.length) throw new Error("Pilih minimal satu barang.");
  const sales = ok(await db().from("sales_source_rows").select("*").in("id", picks.map((p) => p.saleId).filter(Boolean) as string[]));
  if (picks.some((p) => !p.productId)) throw new Error("Ada barang yang belum dipilih.");
  // beberapa baris faktur untuk produk yang sama digabung
  // baris produk yang sama digabung; tanpa baris faktur, harga dihitung dari riwayat saat dibaca
  const perProduk = new Map<string, { qty: number; price: number; date: string | null; source: string | null }>();
  for (const p of picks) {
    const f = sales.find((x) => x.id === p.saleId && x.product_id === p.productId);
    const ada = perProduk.get(p.productId);
    if (ada) ada.qty += p.qty;
    else perProduk.set(p.productId, { qty: p.qty, price: f ? Math.round((Number(f.sales_amount) / Number(f.quantity)) * 100) / 100 : 0, date: f?.transaction_date ?? null, source: f?.id ?? null });
  }
  ok(await db().from("audit_logs").insert({ entity_type: "order_items", entity_id: item.id, action: "revisi_mix", old_value: item, new_value: b, user_id: user }).select("id"));
  ok(await db().from("order_items").insert([...perProduk].map(([product_id, v]) => ({ order_id: item.order_id, product_id, raw_product_name: item.raw_product_name, ordered_qty: v.qty, unit_price_snapshot: v.price > 0 ? v.price : null, price_effective_date: v.date, price_source_id: v.source, price_status: v.price > 0 ? "VALUED" : "NO_PRICE" }))).select("id"));
  const sisa = Number(item.ordered_qty) - picks.reduce((n, p) => n + p.qty, 0);
  if (b.sisakan && sisa > 0) ok(await db().from("order_items").update({ ordered_qty: sisa, normalized_qty: null }).eq("id", item.id).select("id"));
  else ok(await db().from("order_items").delete().eq("id", item.id).select("id"));
  after(() => persist(user).catch((e) => console.error(e)));
  return { jumlah: perProduk.size };
}, true);
