/* eslint-disable @typescript-eslint/no-explicit-any -- baris Supabase belum punya tipe hasil generate */
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
export { convert, rowUnit } from "./units";
import { currentUser } from "@/lib/auth";

export function db() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diisi.");
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Akses mengikuti hak tab "order"; aksi sensitif khusus akun utama. */
export async function handle(fn: (userId: string, admin: boolean) => Promise<unknown>, adminOnly = false) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (!me.tabs.includes("order") || (adminOnly && me.role !== "admin")) return NextResponse.json({ error: "Tidak punya akses." }, { status: 403 });
  try {
    return NextResponse.json(await fn(me.id, me.role === "admin"), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export function ok<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}

/** Supabase membatasi 1000 baris per permintaan. */
export async function all<T = Record<string, any>>(table: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const page = ok(await db().from(table).select("*").order("id").range(from, from + 999)) as T[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}


/** Baca tabel besar per 1000 baris berdasarkan id (tanpa offset yang makin lambat). */
export async function scan(table: string, columns = "*", where: Record<string, string[]> = {}) {
  const out: Record<string, any>[] = [];
  let last = "00000000-0000-0000-0000-000000000000";
  for (;;) {
    let q = db().from(table).select(columns).gt("id", last);
    for (const [col, values] of Object.entries(where)) q = q.in(col, values);
    const page = ok(await q.order("id").limit(1000)) as unknown as Record<string, any>[];
    out.push(...page);
    if (page.length < 1000) return out;
    last = page[page.length - 1].id;
  }
}

const potong = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/** Satu kueri untuk banyak toko sekaligus. `tanggal` kosong = seluruh riwayat. */
async function salesPage(customers: string[], products: string[], tanggal?: string[]) {
  const out: Record<string, any>[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db().from("sales_source_rows").select("id, active, customer_id, product_id, transaction_date, quantity, sales_amount, original_unit, source_row_identifier").in("customer_id", customers).in("product_id", products);
    if (tanggal) q = q.in("transaction_date", tanggal);
    const page = ok(await q.order("customer_id").order("product_id").order("transaction_date").order("id").range(from, from + 999));
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

/** Item berharga hanya butuh penjualan pada tanggal order (untuk dicocokkan);
 *  item tanpa harga butuh riwayat, untuk mencari harga terakhir. */
export async function salesFor(orders: Record<string, any>[], items: Record<string, any>[]) {
  const head = new Map(orders.map((o) => [o.id, o]));
  const kumpul = (list: Record<string, any>[]) => {
    const m = new Map<string, { p: Set<string>; d: Set<string> }>();
    for (const i of list) {
      const o = head.get(i.order_id);
      if (!o?.customer_id || !i.product_id) continue;
      const x = m.get(o.customer_id) ?? { p: new Set<string>(), d: new Set<string>() };
      x.p.add(i.product_id);
      if (o.order_date) x.d.add(o.order_date);
      m.set(o.customer_id, x);
    }
    return m;
  };
  const tugas: (() => Promise<Record<string, any>[]>)[] = [];
  const susun = (m: ReturnType<typeof kumpul>, perTanggal: boolean) => {
    for (const toko of potong([...m], 25)) {
      const ids = toko.map(([c]) => c), mau = new Map(toko);
      const tanggal = perTanggal ? [...new Set(toko.flatMap(([, x]) => [...x.d]))] : [];
      for (const tg of perTanggal ? potong(tanggal, 60) : [undefined])
        for (const pr of potong([...new Set(toko.flatMap(([, x]) => [...x.p]))], 100))
          // buang pasangan toko+barang yang tidak diminta
          tugas.push(async () => (await salesPage(ids, pr, tg)).filter((r) => mau.get(r.customer_id)!.p.has(r.product_id)));
    }
  };
  const berharga = (i: Record<string, any>) => i.unit_price_snapshot != null && head.get(i.order_id)?.order_date;
  susun(kumpul(items.filter(berharga)), true);
  susun(kumpul(items.filter((i) => !berharga(i))), false);
  const out = new Map<string, Record<string, any>>();
  for (const kel of potong(tugas, 8)) for (const rows of await Promise.all(kel.map((t) => t()))) for (const r of rows) out.set(r.id, r);
  return [...out.values()];
}
