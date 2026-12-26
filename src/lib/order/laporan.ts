export type Baris = { orderDate: string; qty: number; fulfilled: number; pending: number; price: number | null };
export function total(a: Baris[]) {
  const n = (f: (i: Baris) => number) => a.reduce((s, i) => s + f(i), 0);
  const order = n((i) => i.qty), realisasi = n((i) => i.fulfilled);
  return { order, realisasi, pending: n((i) => i.pending), persen: order ? (realisasi / order) * 100 : 0, hilang: n((i) => (i.price ?? 0) * i.pending) };
}
/** Periode sebelumnya dengan panjang yang sama. */
export function sebelumnya(dari: string, sampai: string): [string, string] {
  const t = (s: string) => Date.parse(`${s}T00:00:00Z`), iso = (x: number) => new Date(x).toISOString().slice(0, 10);
  const akhir = t(dari) - 86_400_000;
  return [iso(akhir - (t(sampai) - t(dari))), iso(akhir)];
}
