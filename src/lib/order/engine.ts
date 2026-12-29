/** Logika inti Smart Order Tracking. Fungsi murni: dihitung ulang penuh, jadi aman diulang. */
export type Sale = { id: string; customerId: string; productId: string; date: string; qty: number; amount: number; unit: string | null; seq?: number };
export type Item = { id: string; customerId: string; productId: string; orderDate: string; createdAt: string; qty: number; unit: string | null; price: number | null; cancelled?: boolean };
export type Allocation = { itemId: string; saleId: string; date: string; qty: number; amount: number };

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const round = (n: number) => Math.round(n * 1000) / 1000;
const cmp = (a: string[], b: string[]) => a.join("\u0000").localeCompare(b.join("\u0000"));
const same = (a: { customerId: string; productId: string }, b: typeof a) =>
  !!a.customerId && !!a.productId && a.customerId === b.customerId && a.productId === b.productId;

/* ---------- parser WhatsApp ---------- */
const UNIT = "(pcs|pc|can|kaleng|pouch|sachet|sak|zak|karton|ctn|dus|box)";
const UNITS: Record<string, string> = { pc: "PCS", zak: "SAK", ctn: "KARTON", crt: "KARTON", ktn: "KARTON", carton: "KARTON", kaleng: "CAN", klg: "CAN", pch: "POUCH", pak: "PACK", pck: "PACK" };
export const UNIT_LIST = ["PCS", "CAN", "POUCH", "SACHET", "SAK", "KARTON", "DUS", "BOX"];
export const toUnit = (u?: string | null) => {
  const x = u?.trim().toLowerCase();
  if (!x) return null;
  // satuan lain tetap dipakai apa adanya: hanya cocok bila penulisannya sama
  return UNITS[x.replace(/\.$/, "")] ?? x.replace(/\.$/, "").toUpperCase();
};
/** Samakan semua jenis ganti baris, termasuk pemisah tak terlihat dari salinan HP/laptop. */
const rapikanBaris = (s: string) => s.replace(/\r\n?|[\u2028\u2029\u0085\v\f]/g, "\n");
/** Baris "order bolt 10" adalah barang, bukan judul pesan baru. */
const barangBerawalOrder = /^\s*order\b[^:\n]*\s\d+(?:[.,]\d+)?\s*(?:[a-z]+\.?)?\s*$/i;

/** Pisahkan beberapa pesan yang ditempel sekaligus: tiap pesan diawali judul "Order <toko>". */
export function pisahPesan(text: string) {
  const out: string[] = [];
  for (const baris of rapikanBaris(text).split("\n"))
    if (!out.length || (/^\s*order\b/i.test(baris) && !barangBerawalOrder.test(baris))) out.push(baris);
    else out[out.length - 1] += `\n${baris}`;
  return out.length ? out : [""];
}

export function parseMessage(text: string) {
  // judul dibuang; tetapi "order bolt 10 pcs" di baris pertama tetap dibaca sebagai barang
  const isi = rapikanBaris(text).trim();
  const tanpaJudul = /^order\b[^:\n]*\s\d+(?:[.,]\d+)?\s*(?:pcs|pc|can|kaleng|pouch|sachet|sak|zak|karton|ctn|dus|box)\.?\s*(\n|$)/i.test(isi)
    ? isi.replace(/^order\s+/i, "") : isi.replace(/^order\b[^:\n]*:?/i, "");
  return tanpaJudul.split(/[;\n]+|,(?!\d)/)
    .map((raw) => raw.replace(/^\s*(?:[-*•]|\d+[.)](?=\s))\s*/, "").replace(/^\s*order\s+(?=.*\d)/i, "").trim()).filter(Boolean)
    .map((raw) => {
      const end = raw.match(new RegExp(`^(.*?)\\s*[:=x]?\\s+(\\d+(?:[.,]\\d+)?)\\s*${UNIT}?\\.?$`, "i"));
      const start = raw.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*${UNIT}\\s+(.+)$`, "i"));
      const [name, qty, u] = end ? [end[1], end[2], end[3]] : start ? [start[3], start[1], start[2]] : [raw, "", ""];
      const unit = u ? UNITS[u.toLowerCase()] ?? u.toUpperCase() : null;
      // baris tanpa kuantitas tetap dikembalikan agar diperiksa manual
      return { raw, name: name.trim(), qty: qty ? Number(qty.replace(",", ".")) : null, unit };
    });
}

/* ---------- mapping produk / toko ---------- */
export function matchName(name: string, master: { id: string; name: string }[], alias: Record<string, string>) {
  const n = norm(name);
  const exact = master.filter((m) => norm(m.name) === n);
  if (exact.length === 1) return { id: exact[0].id, status: "COCOK" as const, suggestions: [] };
  if (alias[n]) return { id: alias[n], status: "ALIAS" as const, suggestions: [] };
  const words = n.split(" ");
  const suggestions = master.map((m) => ({ ...m, score: words.filter((w) => norm(m.name).split(" ").includes(w)).length / words.length }))
    .filter((m) => m.score >= 0.5).sort((a, b) => b.score - a.score).slice(0, 5);
  // kemiripan hanya rekomendasi, tidak pernah dipilih otomatis
  return { id: null, status: suggestions.length ? ("PERLU_CEK" as const) : ("BELUM_COCOK" as const), suggestions };
}

/* ---------- histori harga ---------- */
export function priceAt(sales: Sale[], item: Pick<Item, "customerId" | "productId" | "orderDate" | "unit">) {
  const past = sales.filter((s) => same(s, item) && s.unit === item.unit && s.date !== "" && s.date <= item.orderDate && s.qty > 0 && s.amount > 0);
  // transaksi lebih baru yang satuannya belum jelas bisa membawa harga baru
  const latest = past.reduce((d, s) => (s.date > d ? s.date : d), "");
  const unclear = sales.filter((s) => same(s, item) && s.unit === null && s.date > latest && s.date <= item.orderDate);
  if (unclear.length) return { status: "UNIT_REVIEW" as const, price: null, date: null, sources: unclear };
  if (!past.length) return { status: "NO_PRICE" as const, price: null, date: null, sources: [] as Sale[] };
  const date = past.reduce((d, s) => (s.date > d ? s.date : d), "");
  // beberapa harga di tanggal yang sama: pakai baris paling bawah di spreadsheet (tanpa rata-rata)
  const sources = past.filter((s) => s.date === date).sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0));
  return { status: "VALUED" as const, price: Math.round((sources[0].amount / sources[0].qty) * 100) / 100, date, sources };
}

/* ---------- rekonsiliasi: toko + tanggal + produk ---------- */
export type Luar = { saleId: string; customerId: string; productId: string; date: string; qty: number; amount: number; jenis: "LEBIH" | "LUAR" };
const kunci = (c: string, p: string, d: string) => `${c}|${p}|${d}`;

export function reconcile(items: Item[], sales: Sale[]) {
  const unique = [...new Map(sales.map((s) => [s.id, s])).values()].filter((s) => s.date && s.qty > 0).sort((a, b) => cmp([a.date, a.id], [b.date, b.id]));
  const sisa = new Map(unique.map((s) => [s.id, s.qty]));
  const jual = new Map<string, Sale[]>();
  for (const s of unique) { const k = kunci(s.customerId, s.productId, s.date); jual.set(k, [...(jual.get(k) ?? []), s]); }
  const allocations: Allocation[] = [];
  const dipesan = new Map<string, number>();
  // urutan FIFO hanya pembukuan internal; status dan angka gabungan dihitung per grup
  const dasar = [...items].sort((a, b) => cmp([a.orderDate, a.createdAt, a.id], [b.orderDate, b.createdAt, b.id])).map((it) => {
    const k = it.customerId && it.productId ? kunci(it.customerId, it.productId, it.orderDate) : "";
    let pending = it.qty;
    if (k && !it.cancelled) {
      dipesan.set(k, round((dipesan.get(k) ?? 0) + it.qty));
      for (const s of jual.get(k) ?? []) {
        const q = Math.min(pending, sisa.get(s.id)!);
        if (q <= 0 || s.unit !== it.unit) continue;
        sisa.set(s.id, round(sisa.get(s.id)! - q));
        pending = round(pending - q);
        allocations.push({ itemId: it.id, saleId: s.id, date: s.date, qty: q, amount: (s.amount / s.qty) * q });
      }
    }
    return { it, k, pending };
  });
  const results = dasar.map(({ it, k, pending }) => {
    const grupOrder = dipesan.get(k) ?? it.qty;
    const terjual = round((jual.get(k) ?? []).reduce((n, s) => n + s.qty, 0));
    const grupRealisasi = Math.min(grupOrder, terjual);
    const status = it.cancelled ? "CANCELLED" : !it.customerId ? "CUSTOMER_REVIEW" : !it.productId ? "PRODUCT_REVIEW" : !it.unit ? "UNIT_REVIEW"
      : grupRealisasi >= grupOrder ? "FULFILLED" : grupRealisasi > 0 ? "PARTIAL" : "WAITING";
    return { ...it, fulfilled: round(it.qty - pending), pending, status, grupOrder, grupRealisasi, lebih: round(Math.max(0, terjual - grupOrder)) };
  });
  // penjualan yang tidak terpakai order: kelebihan qty atau tanpa order sama sekali
  const luar: Luar[] = unique.filter((s) => sisa.get(s.id)! > 0).map((s) => ({
    saleId: s.id, customerId: s.customerId, productId: s.productId, date: s.date, qty: sisa.get(s.id)!, amount: (s.amount / s.qty) * sisa.get(s.id)!,
    jenis: dipesan.has(kunci(s.customerId, s.productId, s.date)) ? "LEBIH" : "LUAR",
  }));
  return { results, allocations, luar };
}

/* ---------- lost sales ---------- */
export function lostSales(results: ReturnType<typeof reconcile>["results"]) {
  let total = 0;
  const unvalued: string[] = [];
  for (const r of results) {
    if (r.status === "CANCELLED" || r.pending <= 0) continue;
    if (r.price == null || r.status.endsWith("REVIEW")) unvalued.push(r.id);
    else total += r.pending * r.price;
  }
  return { total: Math.round(total), unvalued };
}
