import { fetchProdukSemuaBulan } from "@/lib/produk";
import { toUnit } from "@/lib/order/engine";
import { persist } from "@/lib/order/persist";
import { all, db, handle, ok } from "@/lib/order/server";

export const POST = () => handle(async (user) => {
  const sheet = await fetchProdukSemuaBulan();
  const rows = sheet.bulan.flatMap((b) => b.rows);
  const started = new Date().toISOString();
  const master = async (table: string, items: Map<string, object>) => {
    const list = [...items.values()];
    for (let i = 0; i < list.length; i += 500) ok(await db().from(table).upsert(list.slice(i, i + 500), { onConflict: "name", ignoreDuplicates: true }).select("id"));
    return new Map((await all(table)).map((x) => [x.name as string, x.id as string]));
  };
  const cust = await master("customers", new Map(rows.filter((r) => r.pelanggan).map((r) => [r.pelanggan, { name: r.pelanggan, area: r.area, kabupaten: r.kabupaten, kecamatan: r.kecamatan }])));
  const prod = await master("products", new Map(rows.filter((r) => r.barang).map((r) => [r.barang, { name: r.barang, brand: r.brand }])));

  const wet = [...new Set(rows.filter((r) => /wet|pouch|\bcan\b/i.test(r.kategori)).map((r) => prod.get(r.barang)!))];
  for (let i = 0; i < wet.length; i += 200) ok(await db().from("products").update({ mixed_unit: true }).in("id", wet.slice(i, i + 200)).select("id"));

  const old = new Map((await all("sales_source_rows")).map((x) => [x.source_row_identifier, x.row_hash]));
  const seen: Record<string, number> = {};
  let baru = 0, ubah = 0, invalid = 0;
  const payload = rows.map((r) => {
    // identitas tidak memakai nomor baris supaya tahan sisip/urut ulang di sheet
    const key = [r.bulan, r.tanggal, r.pelanggan, r.barang].join("|");
    seen[key] = (seen[key] ?? 0) + 1;
    const id = `${key}|${seen[key]}`, hash = `${r.qty}|${r.penjualan}${r.satuan ? `|${r.satuan}` : ""}`;
    if (!old.has(id)) baru++; else if (old.get(id) !== hash) ubah++;
    if (!r.tanggal || !r.pelanggan || !r.barang || r.qty <= 0) invalid++;
    return { source_sheet: r.bulan, source_row_identifier: id, transaction_date: r.tanggal || null, customer_name_raw: r.pelanggan, customer_id: cust.get(r.pelanggan) ?? null, product_name_raw: r.barang, product_id: prod.get(r.barang) ?? null, quantity: r.qty, sales_amount: r.penjualan, original_unit: toUnit(r.satuan), row_hash: hash, synced_at: started, active: true };
  });
  for (let i = 0; i < payload.length; i += 500)
    ok(await db().from("sales_source_rows").upsert(payload.slice(i, i + 500), { onConflict: "source_row_identifier" }).select("id"));
  // baris yang hilang dari tab yang berhasil dibaca dinonaktifkan agar tidak terhitung dobel
  const gone = ok(await db().from("sales_source_rows").update({ active: false }).in("source_sheet", sheet.bulan.map((b) => b.label)).lt("synced_at", started).eq("active", true).select("id"));
  const log = { rows_read: rows.length, rows_new: baru, rows_updated: ubah, rows_invalid: invalid, rows_removed: gone.length, status: sheet.catatan.length ? "SEBAGIAN" : "OK", message: sheet.catatan.join("; "), created_by: user };
  ok(await db().from("sync_logs").insert(log).select("id"));
  await persist(user);
  return log;
}, true);
