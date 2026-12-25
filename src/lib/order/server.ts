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

/** Urutan mengikuti indeks (customer_id, product_id, transaction_date) supaya tidak menyisir seluruh tabel. */
async function salesPage(customer: string, products: string[]) {
  const out: Record<string, any>[] = [];
  for (let from = 0; ; from += 1000) {
    const page = ok(await db().from("sales_source_rows").select("id, active, customer_id, product_id, transaction_date, quantity, sales_amount, original_unit, source_row_identifier").eq("customer_id", customer).in("product_id", products)
      .order("product_id").order("transaction_date").order("id").range(from, from + 999));
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

/** Hanya penjualan toko + produk yang ada di order, bukan seluruh riwayat. */
export async function salesFor(orders: Record<string, any>[], items: Record<string, any>[]) {
  const customerOf = new Map(orders.map((o) => [o.id, o.customer_id]));
  const want = new Map<string, Set<string>>();
  for (const i of items) {
    const c = customerOf.get(i.order_id);
    if (c && i.product_id) want.set(c, (want.get(c) ?? new Set()).add(i.product_id));
  }
  const list = [...want], out: Record<string, any>[] = [];
  for (let i = 0; i < list.length; i += 15) {
    const part = await Promise.all(list.slice(i, i + 15).map(async ([c, ids]) => {
      const products = [...ids], rows: Record<string, any>[] = [];
      for (let j = 0; j < products.length; j += 100) rows.push(...(await salesPage(c, products.slice(j, j + 100))));
      return rows;
    }));
    out.push(...part.flat());
  }
  return out;
}
