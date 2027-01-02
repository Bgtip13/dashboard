import { NAMA_BULAN, urutanBulan, type ProdukBulanData, type ProdukSemua } from "./produk";

/**
 * Saran Produk per toko.
 *
 * Aturan:
 *  - Riwayat  = N bulan SEBELUM bulan berjalan (default 3), dari tab bulan yang sudah dibaca
 *               `fetchProdukSemuaBulan` (tidak ada permintaan tambahan ke Google).
 *  - Saran    = barang yang diambil toko itu di riwayat, tetapi BELUM diambil di bulan berjalan.
 *  - Sebuah barang dianggap "diambil" pada suatu bulan bila kuantitas bersihnya > 0
 *    (baris retur / minus tidak dihitung sebagai pengambilan).
 *  - Dikelompokkan per brand. Di dalam brand ditampilkan SEMUA item brand tsb. (katalog dari
 *    data riwayat + bulan berjalan, semua toko) dengan status:
 *      saran  → pernah diambil toko ini di riwayat, belum bulan ini
 *      sudah  → sudah diambil toko ini bulan ini
 *      belum  → belum pernah diambil toko ini pada periode riwayat (peluang baru)
 *
 * Catatan: tab dibedakan per tahun berjalan, jadi di awal tahun (Jan–Mar) riwayat otomatis
 * lebih pendek dari 3 bulan.
 */
export const BULAN_RIWAYAT = 3;

/**
 * Hanya kategori ini yang ikut dihitung & disarankan (baris kategori lain diabaikan seluruhnya,
 * termasuk dari daftar item brand). Pencocokan tidak peduli huruf besar/kecil, spasi, atau tanda baca
 * ("Dry Food" = "DRYFOOD").
 */
export const KATEGORI_SARAN = [
  "DRYFOOD", "DRYFOOD FRESHPACK", "PASIR", "SNACK", "TOFU", "WETFOOD CAN", "WETFOOD POUCH",
] as const;
const normKat = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
const KATEGORI_OK: ReadonlySet<string> = new Set(KATEGORI_SARAN.map(normKat));
export const kategoriDisarankan = (kategori: string) => KATEGORI_OK.has(normKat(kategori));

export type StatusItem = "saran" | "sudah" | "belum";

export type ItemSaran = {
  barang: string;
  kategori: string;
  status: StatusItem;
  /** Berapa bulan (dari riwayat) barang ini diambil toko */
  bulanAmbil: number;
  /** Per bulan riwayat (urut lama → baru): diambil atau tidak */
  dots: boolean[];
  /** Rata-rata per bulan SAAT diambil */
  avgQty: number;
  avgRp: number;
  /** Tanggal ISO terakhir diambil di riwayat ("" bila tidak ada tanggal / belum pernah) */
  terakhir: string;
  /** Qty yang sudah diambil bulan ini (status "sudah") */
  qtyIni: number;
  /** Jumlah toko LAIN yang mengambil barang ini pada periode riwayat + bulan ini */
  tokoLain: number;
};

export type BrandSaran = {
  brand: string;
  brandLabel: string;
  items: ItemSaran[];
  nSaran: number;
  nSudah: number;
  nBelum: number;
  /** Σ rata-rata penjualan per bulan dari item berstatus "saran" */
  potensi: number;
};

export type HasilSaran = {
  /** Label bulan riwayat yang dipakai, urut lama → baru, mis. "September 2026" */
  bulanRiwayat: string[];
  brands: BrandSaran[];
  /** Brand yang punya riwayat tetapi seluruh itemnya sudah diambil bulan ini */
  brandLengkap: number;
  /** Toko punya transaksi di riwayat? Bila tidak, tidak ada dasar untuk menyarankan */
  adaRiwayat: boolean;
};

const idxBulan = (label: string) => NAMA_BULAN.findIndex((n) => label.startsWith(n));

/** Tab bulan yang dipakai sebagai riwayat (maks. `n` bulan tepat sebelum bulan berjalan), urut lama → baru. */
export function bulanRiwayat(
  semua: ProdukSemua | undefined, labelSekarang: string, n = BULAN_RIWAYAT,
): ProdukBulanData[] {
  if (!semua) return [];
  const i = urutanBulan(labelSekarang);
  return semua.bulan
    .filter((b) => { const k = urutanBulan(b.label); return k >= i - n && k < i; })
    .sort((a, b) => urutanBulan(a.label) - urutanBulan(b.label));
}

type Bln = { qty: number; rp: number; last: string };
type Acc = {
  barang: string; brand: string; kategori: string;
  toko: Set<string>;
  bln: Map<string, Bln>;
};

export function hitungSaran(
  semua: ProdukSemua | undefined, toko: string, labelSekarang: string,
): HasilSaran | null {
  if (!semua || !toko) return null;
  const riwayat = bulanRiwayat(semua, labelSekarang);
  const sekarang = semua.bulan.find((b) => b.label === labelSekarang);
  const labels = riwayat.map((b) => b.label);

  const m = new Map<string, Acc>();
  let adaRiwayat = false;
  for (const b of [...riwayat, ...(sekarang ? [sekarang] : [])]) {
    const isRiwayat = b.label !== labelSekarang;
    for (const r of b.rows) {
      if (!r.barang || !kategoriDisarankan(r.kategori)) continue;
      const k = r.barang.toLowerCase();
      let a = m.get(k);
      if (!a) { a = { barang: r.barang, brand: r.brand, kategori: r.kategori, toko: new Set(), bln: new Map() }; m.set(k, a); }
      if (!a.brand && r.brand) a.brand = r.brand;
      if (!a.kategori && r.kategori) a.kategori = r.kategori;
      if (r.qty > 0) a.toko.add(r.pelanggan);
      if (r.pelanggan !== toko) continue;
      if (isRiwayat) adaRiwayat = true;
      let v = a.bln.get(b.label);
      if (!v) { v = { qty: 0, rp: 0, last: "" }; a.bln.set(b.label, v); }
      v.qty += r.qty; v.rp += r.penjualan;
      if (r.tanggal && r.tanggal > v.last) v.last = r.tanggal;
    }
  }

  const perBrand = new Map<string, ItemSaran[]>();
  for (const a of m.values()) {
    let bulanAmbil = 0, sumQty = 0, sumRp = 0, terakhir = "";
    const dots = labels.map((l) => {
      const v = a.bln.get(l);
      const ok = !!v && v.qty > 0;
      if (ok) {
        bulanAmbil++; sumQty += v!.qty; sumRp += v!.rp;
        if (v!.last > terakhir) terakhir = v!.last;
      }
      return ok;
    });
    const ini = a.bln.get(labelSekarang);
    const sudah = !!ini && ini.qty > 0;
    const status: StatusItem = sudah ? "sudah" : bulanAmbil > 0 ? "saran" : "belum";
    const item: ItemSaran = {
      barang: a.barang, kategori: a.kategori, status, bulanAmbil, dots,
      avgQty: bulanAmbil ? sumQty / bulanAmbil : 0,
      avgRp: bulanAmbil ? sumRp / bulanAmbil : 0,
      terakhir, qtyIni: sudah ? ini!.qty : 0,
      tokoLain: a.toko.has(toko) ? a.toko.size - 1 : a.toko.size,
    };
    const arr = perBrand.get(a.brand);
    if (arr) arr.push(item); else perBrand.set(a.brand, [item]);
  }

  const urutStatus: Record<StatusItem, number> = { saran: 0, sudah: 1, belum: 2 };
  const brands: BrandSaran[] = [];
  let brandLengkap = 0;
  for (const [brand, items] of perBrand) {
    const nSaran = items.filter((i) => i.status === "saran").length;
    const nSudah = items.filter((i) => i.status === "sudah").length;
    if (nSaran === 0) { if (nSudah > 0 && items.some((i) => i.bulanAmbil > 0)) brandLengkap++; continue; }
    items.sort((x, y) =>
      urutStatus[x.status] - urutStatus[y.status]
      || (x.status === "belum" ? y.tokoLain - x.tokoLain : y.bulanAmbil - x.bulanAmbil || y.avgRp - x.avgRp)
      || x.barang.localeCompare(y.barang));
    brands.push({
      brand, brandLabel: brand || "Tanpa brand", items, nSaran, nSudah,
      nBelum: items.length - nSaran - nSudah,
      potensi: items.reduce((s, i) => s + (i.status === "saran" ? i.avgRp : 0), 0),
    });
  }
  brands.sort((x, y) => y.potensi - x.potensi || y.nSaran - x.nSaran || x.brandLabel.localeCompare(y.brandLabel));

  return { bulanRiwayat: labels, brands, brandLengkap, adaRiwayat };
}
