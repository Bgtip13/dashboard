/* eslint-disable @typescript-eslint/no-explicit-any -- baris Supabase */
import { all, db, ok } from "./server";

const cache = new Map<string, { at: number; harga: Promise<number | null> }>();

/** Transaksi terakhir barang ini (area tertentu atau semua toko), sampai tanggal order. */
function terakhir(productId: string, date: string, area: string) {
  const key = `${productId}|${date}|${area}`, lama = cache.get(key);
  if (lama && Date.now() - lama.at < 600_000) return lama.harga;
  const harga = (async () => {
    let q = db().from("sales_source_rows").select(area ? "sales_amount, quantity, customers!inner(area)" : "sales_amount, quantity")
      .eq("product_id", productId).eq("active", true).gt("quantity", 0).gt("sales_amount", 0).lte("transaction_date", date);
    if (area) q = q.eq("customers.area", area);
    const [s] = ok(await q.order("transaction_date", { ascending: false }).limit(1)) as any[];
    return s ? Math.round((Number(s.sales_amount) / Number(s.quantity)) * 100) / 100 : null;
  })();
  cache.set(key, { at: Date.now(), harga });
  harga.catch(() => cache.delete(key));
  return harga;
}

/** Hanya untuk item tanpa harga dari toko sendiri; ditandai estimasi dan tidak disimpan. */
export async function beriEstimasi<T extends { productId: string; customerId: string; orderDate: string; price: number | null }>(items: T[]) {
  const out: (T & { estimasi?: boolean })[] = [...items];
  const kosong = out.map((i, n) => ({ i, n })).filter((x) => x.i.price == null && x.i.productId);
  if (!kosong.length) return out;
  const area = new Map((await all("customers")).map((c) => [c.id as string, (c.area as string) || ""]));
  for (let a = 0; a < kosong.length; a += 15) {
    await Promise.all(kosong.slice(a, a + 15).map(async ({ i, n }) => {
      const wilayah = area.get(i.customerId);
      const harga = (wilayah ? await terakhir(i.productId, i.orderDate, wilayah) : null) ?? (await terakhir(i.productId, i.orderDate, ""));
      if (harga != null) out[n] = { ...i, price: harga, estimasi: true };
    }));
  }
  return out;
}
