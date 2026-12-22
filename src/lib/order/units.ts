/* eslint-disable @typescript-eslint/no-explicit-any -- baris Supabase */
/** Spreadsheet tidak punya satuan: semua kuantitas dibandingkan apa adanya. */
export function convert(qty: number, ..._: unknown[]) {
  return { qty, unit: "QTY", factor: 1 };
}
export function rowUnit(..._: unknown[]) {
  return "QTY";
}
