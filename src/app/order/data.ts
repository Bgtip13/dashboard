/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
const memo = new Map<string, { at: number; hasil: Promise<any> }>();

/** Ringkasan dan Pending memakai data yang sama: simpan 2 menit agar pindah tab instan. */
export function ambilPending(): Promise<any> {
  const lama = memo.get("pending");
  if (lama && Date.now() - lama.at < 120_000) return lama.hasil;
  const hasil = fetch("/api/order/orders?pending=1").then(async (r) => {
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    return j;
  });
  memo.set("pending", { at: Date.now(), hasil });
  hasil.catch(() => memo.delete("pending"));
  return hasil;
}
export const buangCache = () => memo.clear();

/** Daftar toko dan produk terakhir, ditampilkan dulu sambil yang baru dimuat. */
export const simpanan: { lists: any } = { lists: null };
