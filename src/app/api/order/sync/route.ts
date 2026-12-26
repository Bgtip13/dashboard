import { fetchProdukBulan } from "@/lib/produk";
import { toUnit } from "@/lib/order/engine";
import { persist } from "@/lib/order/persist";
import { lupakanMaster, pencariToko } from "@/lib/order/toko";
import { all, db, handle, ok, scan } from "@/lib/order/server";

export const maxDuration = 300;

export const GET = () => handle(async () => ({ last: ok(await db().from("sync_logs").select("created_at").in("status", ["OK", "SEBAGIAN"]).order("created_at", { ascending: false }).limit(1))[0]?.created_at }));

export const POST = () => handle(async (user) => {
  // cegah dua sinkron berjalan bersamaan (tombol ditekan dua kali atau dua pengguna)
  const jalan = ok(await db().from("sync_logs").select("id").eq("status", "BERJALAN").gte("created_at", new Date(Date.now() - 300_000).toISOString()).limit(1));
  if (jalan.length) throw new Error("Sinkron lain sedang berjalan. Tunggu beberapa menit.");
  const kunci = ok(await db().from("sync_logs").insert({ status: "BERJALAN", created_by: user }).select("id").single()).id;
  try {
  lupakanMaster(); // tombol sinkron juga membaca ulang MASTER_TOKO
  // rutin hanya bulan berjalan (tanggal 1-7 ikut bulan lalu); semua bulan bila database masih kosong
  const kosong = !ok(await db().from("sales_source_rows").select("id").limit(1)).length;
  const [, m, d] = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }).split("-").map(Number);
  const pilih = d <= 7 && m > 1 ? [m - 2, m - 1] : [m - 1];
  const sheet = await fetchProdukBulan(kosong ? undefined : pilih);
  const bulan = sheet.bulan;
  const rows = bulan.flatMap((b) => b.rows);
  const started = new Date().toISOString();
  const master = async (table: string, items: Map<string, object>) => {
    const list = [...items.values()];
    for (let i = 0; i < list.length; i += 500) {
      const part = list.slice(i, i + 500);
      let res = await db().from(table).upsert(part, { onConflict: "name" }).select("id");
      // kolom category belum dibuat (SQL 005): simpan tanpa kategori
      if (res.error?.message.includes("category")) res = await db().from(table).upsert(part.map((x) => ({ ...x, category: undefined })), { onConflict: "name" }).select("id");
      ok(res);
    }
    return new Map((await all(table)).map((x) => [x.name as string, x.id as string]));
  };
  const semuaToko = await master("customers", new Map(rows.filter((r) => r.pelanggan).map((r) => [r.pelanggan, { name: r.pelanggan, area: r.area, kabupaten: r.kabupaten, kecamatan: r.kecamatan }])));
  // nama di penjualan yang beda huruf/tanda baca tetap masuk ke toko yang sama
  const temu = pencariToko([...semuaToko].map(([name, id]) => ({ name, id })));
  const cust = new Map(rows.map((r) => [r.pelanggan, temu(r.pelanggan)?.id as string | undefined]));
  const prod = await master("products", new Map(rows.filter((r) => r.barang).map((r) => [r.barang, { name: r.barang, brand: r.brand, category: r.kategori }])));

  const wet = [...new Set(rows.filter((r) => /wet|pouch|\bcan\b/i.test(r.kategori)).map((r) => prod.get(r.barang)!))];
  for (let i = 0; i < wet.length; i += 200) ok(await db().from("products").update({ mixed_unit: true }).in("id", wet.slice(i, i + 200)).select("id"));

  const stored = await scan("sales_source_rows", "id, source_row_identifier, row_hash, source_sheet, active", { source_sheet: bulan.map((b) => b.label) });
  const old = new Map(stored.map((x) => [x.source_row_identifier, x]));
  const seen: Record<string, number> = {};
  let baru = 0, ubah = 0, invalid = 0;
  const payload = rows.map((r) => {
    // identitas tidak memakai nomor baris supaya tahan sisip/urut ulang di sheet
    const key = [r.bulan, r.tanggal, r.pelanggan, r.barang].join("|");
    seen[key] = (seen[key] ?? 0) + 1;
    const id = `${key}|${seen[key]}`, hash = `${r.qty}|${r.penjualan}${r.satuan ? `|${r.satuan}` : ""}`;
    if (!old.has(id)) baru++; else if (old.get(id)!.row_hash !== hash) ubah++;
    if (!r.tanggal || !r.pelanggan || !r.barang || r.qty <= 0) invalid++;
    return { source_sheet: r.bulan, source_row_identifier: id, transaction_date: r.tanggal || null, customer_name_raw: r.pelanggan, customer_id: cust.get(r.pelanggan) ?? null, product_name_raw: r.barang, product_id: prod.get(r.barang) ?? null, quantity: r.qty, sales_amount: r.penjualan, original_unit: toUnit(r.satuan), row_hash: hash, synced_at: started, active: true };
  });
  // hanya kirim baris baru, berubah, atau yang muncul kembali
  const changed = payload.filter((x) => { const o = old.get(x.source_row_identifier); return !o || !o.active || o.row_hash !== x.row_hash; });
  for (let i = 0; i < changed.length; i += 1000)
    ok(await db().from("sales_source_rows").upsert(changed.slice(i, i + 1000), { onConflict: "source_row_identifier" }).select("id").limit(1));
  // baris yang hilang dari tab yang berhasil dibaca dinonaktifkan agar tidak terhitung dobel
  const current = new Set(payload.map((x) => x.source_row_identifier)), sheets = new Set<string>(bulan.map((b) => b.label));
  const gone = stored.filter((x) => x.active && sheets.has(x.source_sheet) && !current.has(x.source_row_identifier)).map((x) => x.id);
  for (let i = 0; i < gone.length; i += 200) ok(await db().from("sales_source_rows").update({ active: false }).in("id", gone.slice(i, i + 200)).select("id"));
  const log = { rows_read: rows.length, rows_new: baru, rows_updated: ubah, rows_invalid: invalid, rows_removed: gone.length, status: sheet.catatan.length ? "SEBAGIAN" : "OK", message: sheet.catatan.join("; "), created_by: user };
  ok(await db().from("sync_logs").update(log).eq("id", kunci).select("id"));
  await persist(user);
  return log;
  } catch (e) {
    await db().from("sync_logs").update({ status: "GAGAL", message: (e as Error).message }).eq("id", kunci);
    throw e;
  }
});
