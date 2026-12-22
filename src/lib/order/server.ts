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

