/* eslint-disable @typescript-eslint/no-explicit-any -- baris Supabase */
/** Ke satuan dasar; null bila satuan/konversi belum diketahui (tidak pernah ditebak). */
export function convert(qty: number, unit: string | null, base: string | null, productId: string, convs: Record<string, any>[]) {
  if (!unit) return null;
  // satuan yang sama langsung cocok, tanpa perlu mengisi satuan dasar dulu
  if (!base || unit === base) return { qty, unit, factor: 1 };
  const c = convs.find((x) => x.active && x.product_id === productId && x.source_unit === unit && x.base_unit === base);
  return c ? { qty: qty * Number(c.conversion_factor), unit: base, factor: Number(c.conversion_factor) } : null;
}

/** Satuan baris: kolom sheet, lalu konfirmasi admin, lalu satuan dasar (hanya produk yang tidak campur). */
export function rowUnit(r: Record<string, any>, p?: Record<string, any>): string | null {
  return r.original_unit ?? (r.confirmed_hash === r.row_hash ? r.confirmed_unit : null) ?? (p && !p.mixed_unit ? p.base_unit : null);
}
