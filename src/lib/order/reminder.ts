/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
/** Satu reminder per toko + produk + tanggal; selesai bila terpenuhi, termasuk lewat order berikutnya. */
export function susunReminder(items: any[]) {
  const out = new Map<string, { key: string; customerId: string; productId: string; tanggal: string; pending: number; alasan: string; selesai?: string; label?: string }>();
  for (const i of items) {
    if (!i.catatan) continue;
    const penuh = (x: any) => x.grupRealisasi >= x.grupOrder;
    const susulan = items.find((x) => x.customerId === i.customerId && x.productId === i.productId && x.orderDate > i.orderDate && penuh(x));
    const key = `${i.customerId}|${i.productId ?? i.id}|${i.orderDate}`, ada = out.get(key);
    if (ada) ada.pending += i.pending;
    else out.set(key, { key, customerId: i.customerId, productId: i.productId, tanggal: i.orderDate, pending: i.pending, alasan: i.catatan, label: i.label, selesai: penuh(i) ? i.orderDate : susulan?.orderDate });
  }
  return [...out.values()];
}

/** Jumlah order toko pada tanggal itu dan barang yang sudah pernah diinput. */
export function cekDuplikat(orders: any[], rows: any[], tanggal: string, produk: string[]) {
  const sama = orders.filter((o) => o.order_date === tanggal && o.status !== "CANCELLED");
  const ids = new Set(sama.map((o) => o.id));
  return { jumlahOrder: sama.length, barangSama: rows.filter((r) => ids.has(r.order_id) && produk.includes(r.product_id)).length };
}
