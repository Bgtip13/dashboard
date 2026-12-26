"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useState } from "react";
import { Alasan } from "./Alasan";

export function PilihBanyak({ items, onSimpan }: { items: any[]; onSimpan: (ids: string[], teks: string) => void }) {
  const [buka, setBuka] = useState(false);
  const [pilih, setPilih] = useState<string[]>([]);
  const ids = pilih.filter((id) => items.some((i) => i.id === id));
  if (!buka) return <button type="button" className="btn-ghost text-sm" onClick={() => setBuka(true)}>☑ Pilih beberapa untuk alasan</button>;
  return (
    <div className="space-y-2 rounded-2xl border border-indigo-400/50 p-3 text-sm">
      <div className="flex justify-between"><button type="button" className="underline" onClick={() => setPilih(ids.length === items.length ? [] : items.map((i) => i.id))}>{ids.length === items.length ? "Batal semua" : `Pilih semua (${items.length})`}</button><button type="button" aria-label="Tutup" title="Tutup" onClick={() => setBuka(false)}>✕</button></div>
      <div className="max-h-72 overflow-y-auto">
        {items.map((i) => <label key={i.id} className="flex gap-2 border-b border-white/10 py-2"><input type="checkbox" className="h-5 w-5 shrink-0" checked={ids.includes(i.id)} onChange={(e) => setPilih(e.target.checked ? [...ids, i.id] : ids.filter((x) => x !== i.id))} /><span className="min-w-0 break-words">{i.toko} · {i.barang} · {i.pending}{i.catatan ? ` · ${i.catatan}` : ""}</span></label>)}
      </div>
      {ids.length > 0 && <Alasan key={ids.length} ids={ids} label={`✎ Terapkan alasan ke ${ids.length} barang`} onSimpan={(t) => { onSimpan(ids, t); setPilih([]); }} />}
    </div>
  );
}
