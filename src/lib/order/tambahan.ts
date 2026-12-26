/* eslint-disable @typescript-eslint/no-explicit-any -- baris Supabase */
import { compute } from "./compute";
import { db, ok, salesFor, scan } from "./server";

export const OTOMATIS = "Otomatis dari penjualan";

/** Barang terjual di tanggal terkait yang tidak ada di order: masukkan ke order tersebut. */
export async function tambahDariPenjualan(user: string) {
  const sejak = new Date(Date.now() - 45 * 86_400_000).toISOString().slice(0, 10);
  const baru = ok(await db().from("orders").select("customer_id").gte("order_date", sejak).neq("status", "CANCELLED"));
  if (!baru.length) return 0;
  const toko = [...new Set(baru.map((o) => o.customer_id as string))];
  const orders = await scan("orders", "*", { customer_id: toko });
  const items = await scan("order_items", "*", { order_id: orders.map((o) => o.id) });
  const terbaru: Record<string, any>[] = [];
  for (let from = 0; ; from += 1000) {
    const page = ok(await db().from("sales_source_rows").select("*").in("customer_id", toko).eq("active", true).gte("transaction_date", sejak)
      .gt("quantity", 0).gt("sales_amount", 0).order("id").range(from, from + 999));
    terbaru.push(...page);
    if (page.length < 1000) break;
  }
  const { allocations } = compute([], [], [...(await salesFor(orders, items)), ...terbaru], orders, items);
  const terpakai = new Map<string, number>();
  for (const a of allocations) terpakai.set(a.saleId, (terpakai.get(a.saleId) ?? 0) + a.qty);
  // yang pernah ditambahkan (lalu mungkin Anda hapus) tidak dimasukkan lagi
  const pernah = new Set(ok(await db().from("audit_logs").select("entity_id").eq("action", "auto_tambah").limit(10000)).map((x) => x.entity_id));

  const tambah = new Map<string, any>(), sumber: string[] = [];
  // order terbaru lebih dulu; order yang masih punya Mix dilewati (ditangani lewat Revisi)
  const urut = orders.filter((o) => o.status !== "CANCELLED" && o.order_date >= sejak).sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const o of urut) {
    const milik = items.filter((i) => i.order_id === o.id);
    if (milik.some((i) => !i.product_id)) continue;
    const realisasi = allocations.filter((a) => milik.some((i) => i.id === a.itemId)).map((a) => a.date).sort()[0];
    const tanggal = new Set([o.order_date, realisasi]);
    const ada = new Set(milik.map((i) => i.product_id));
    for (const s of terbaru) {
      const sisa = Number(s.quantity) - (terpakai.get(s.id) ?? 0);
      if (s.customer_id !== o.customer_id || !s.product_id || !tanggal.has(s.transaction_date) || s.transaction_date < o.order_date || ada.has(s.product_id) || pernah.has(s.id) || sisa <= 0) continue;
      pernah.add(s.id); sumber.push(s.id);
      const key = `${o.id}|${s.product_id}`, x = tambah.get(key);
      if (x) x.ordered_qty += sisa;
      else tambah.set(key, { order_id: o.id, product_id: s.product_id, raw_product_name: OTOMATIS, ordered_qty: sisa, unit_price_snapshot: Math.round((Number(s.sales_amount) / Number(s.quantity)) * 100) / 100, price_effective_date: s.transaction_date, price_source_id: s.id, price_status: "VALUED" });
    }
  }
  if (!tambah.size) return 0;
  ok(await db().from("order_items").insert([...tambah.values()]).select("id"));
  ok(await db().from("audit_logs").insert(sumber.map((id) => ({ entity_type: "sales_source_rows", entity_id: id, action: "auto_tambah", old_value: null, new_value: null, user_id: user }))).select("id"));
  return tambah.size;
}
