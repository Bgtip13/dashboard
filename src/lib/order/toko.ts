/* eslint-disable @typescript-eslint/no-explicit-any -- baris Supabase */
import { parseCsv } from "@/lib/csv";
import { norm } from "./engine";
import { all, db, ok } from "./server";
import { parseToko, type Toko } from "./toko-parse";

let cache: { at: number; data: Toko[] } | null = null;

async function bacaMaster() {
  if (cache && Date.now() - cache.at < 600_000) return cache.data;
  const id = (process.env.NEXT_PUBLIC_SHEET_TOKO_ID || process.env.NEXT_PUBLIC_SHEET_PRODUK_ID || "").trim();
  if (!id) throw new Error("ID spreadsheet belum diisi.");
  const res = await fetch(`https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&headers=0&sheet=${"MASTER_TOKO"}&_=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Tab MASTER_TOKO tidak terbaca (HTTP ${res.status}).`);
  const data = parseToko(parseCsv(await res.text()) as string[][]);
  cache = { at: Date.now(), data };
  return data;
}

/** Nama persis lebih dulu, lalu tanpa beda huruf besar/tanda baca. */
export function pencariToko(rows: Record<string, any>[]) {
  const persis = new Map(rows.map((c) => [c.name as string, c])), mirip = new Map<string, Record<string, any>>();
  for (const c of rows) if (!mirip.has(norm(c.name))) mirip.set(norm(c.name), c);
  return (name: string) => persis.get(name) ?? mirip.get(norm(name));
}

/** Daftar toko = isi MASTER_TOKO, ditambah toko lama yang sudah punya order. */
export const lupakanMaster = () => { cache = null; };

export async function daftarToko(orderToko: string[]) {
  const awal = bacaMaster();
  awal.catch(() => {});
  let rows = await all("customers");
  try {
    const master = await awal;
    const ada = pencariToko(rows);
    const baru = master.filter((t) => !ada(t.name));
    for (let i = 0; i < baru.length; i += 500) ok(await db().from("customers").upsert(baru.slice(i, i + 500), { onConflict: "name", ignoreDuplicates: true }).select("id"));
    if (baru.length) rows = await all("customers");
    const cari = pencariToko(rows), hasil = new Map<string, Record<string, any>>();
    for (const t of master) {
      const c = cari(t.name)!;
      hasil.set(c.id, { ...c, ...t, id: c.id });
    }
    for (const c of rows) if (orderToko.includes(c.id) && !hasil.has(c.id)) hasil.set(c.id, c);
    return { customers: [...hasil.values()], masterError: "" };
  } catch (e) {
    console.error(e);
    return { customers: rows, masterError: (e as Error).message };
  }
}
