const teks = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const kunci = (s: unknown) => teks(s).toUpperCase().replace(/[^A-Z0-9]/g, "");
const NAMA = ["NAMATOKO", "NAMAPELANGGAN", "PELANGGAN", "TOKO", "CUSTOMER", "NAMACUSTOMER", "OUTLET", "NAMAOUTLET"];

export type Toko = { name: string; area: string; kabupaten: string; kecamatan: string };

/** Cari baris judul (yang memuat nama toko dan AREA), lalu baca kolom menurut judulnya. */
export function parseToko(rows: string[][]): Toko[] {
  const h = rows.slice(0, 15).findIndex((r) => r.some((c) => kunci(c) === "AREA") && r.some((c) => kunci(c) === "EXISTING") && r.some((c) => NAMA.includes(kunci(c))));
  if (h < 0) throw new Error(`Judul kolom nama toko dan Area tidak ditemukan di tab MASTER_TOKO. Judul terbaca: ${(rows[0] ?? []).map(teks).filter(Boolean).slice(0, 10).join(", ")}`);
  const judul = rows[h].map(kunci);
  const kol = (...n: string[]) => n.map((x) => judul.indexOf(x)).find((i) => i >= 0) ?? -1;
  const cNama = kol(...NAMA), cArea = kol("AREA"), cKab = kol("KABUPATEN", "KABKOTA", "KOTA"), cKec = kol("KECAMATAN");
  const out = new Map<string, Toko>();
  for (const r of rows.slice(h + 1)) {
    const name = teks(r[cNama]);
    if (name) out.set(name, { name, area: teks(r[cArea]), kabupaten: teks(r[cKab]), kecamatan: teks(r[cKec]) });
  }
  return [...out.values()];
}
