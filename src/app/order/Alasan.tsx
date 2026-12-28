"use client";
import { useState } from "react";
import { buangCache } from "./data";

export const PILIHAN = ["Stok kosong", "Stok kurang", "Dikirim menyusul", "Toko batal / kurangi", "Kendala pembayaran"];

/** Alasan satu barang, atau sekaligus beberapa barang (mis. semua yang belum di satu order). */
export function Alasan({ ids, awal, label = "+ Alasan", onSimpan }: { ids: string[]; awal?: string | null; label?: string; onSimpan?: (teks: string) => void }) {
  const [tersimpan, setTersimpan] = useState(awal ?? "");
  const [teks, setTeks] = useState(awal ?? "");
  const [buka, setBuka] = useState(false);
  const [info, setInfo] = useState("");
  const simpan = async () => {
    setInfo("Menyimpan…");
    const r = await fetch("/api/order/alasan", { method: "POST", body: JSON.stringify({ itemIds: ids, alasan: teks }) });
    if (!r.ok) return setInfo((await r.json()).error);
    buangCache(); setTersimpan(teks.trim()); setInfo(""); setBuka(false); onSimpan?.(teks.trim());
  };
  if (!buka) return (
    <button type="button" className="mt-1 block text-left text-xs underline" onClick={() => setBuka(true)}>
      {tersimpan ? <span className="text-sky-600">Alasan: {tersimpan} ✎</span> : label}
    </button>
  );
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <input autoFocus list="alasan-pilihan" aria-label="Alasan" placeholder="Misal: Stok kosong" maxLength={200} className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/5 px-2 text-base outline-none" value={teks} onChange={(e) => setTeks(e.target.value)} />
      <button type="button" className="btn-ink text-xs" onClick={simpan}>Simpan</button>
      <button type="button" className="btn-ghost text-xs" onClick={() => setBuka(false)}>Batal</button>
      {info && <span className="text-xs text-rose-500">{info}</span>}
      <datalist id="alasan-pilihan">{PILIHAN.map((p) => <option key={p} value={p} />)}</datalist>
    </div>
  );
}
