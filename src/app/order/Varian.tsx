"use client";
import { useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { norm } from "@/lib/order/engine";

type P = { id: string; name: string; brand?: string };

/** "Barang A all varian @10": cari, centang, isi qty sekali. */
export function Varian({ products, onTambah, onTutup }: { products: P[]; onTambah: (ids: string[], qty: number) => void; onTutup: () => void }) {
  const [cari, setCari] = useState("");
  const [qty, setQty] = useState(0);
  const [pilih, setPilih] = useState<string[]>([]);
  const kata = norm(cari).split(" ").filter(Boolean);
  const hasil = kata.length ? products.filter((p) => kata.every((k) => norm(`${p.brand ?? ""} ${p.name}`).includes(k))).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const semua = hasil.length > 0 && hasil.every((p) => pilih.includes(p.id));
  const field = "h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-base outline-none";
  return (
    <div className="space-y-2 rounded-2xl border border-indigo-400/50 p-3">
      <div className="flex justify-between text-sm font-semibold"><span>Tambah semua varian</span><button type="button" onClick={onTutup}>✕</button></div>
      <input autoFocus className={`${field} w-full`} placeholder="🔍 Nama barang / brand…" value={cari} onChange={(e) => setCari(e.target.value)} />
      {hasil.length > 0 && <button type="button" className="text-sm underline" onClick={() => setPilih(semua ? pilih.filter((i) => !hasil.some((p) => p.id === i)) : [...new Set([...pilih, ...hasil.map((p) => p.id)])])}>{semua ? "Batal pilih semua" : `Pilih semua (${hasil.length})`}</button>}
      <div className="max-h-72 overflow-y-auto">
        {hasil.slice(0, 100).map((p) => (
          <label key={p.id} className="flex items-center gap-2 border-b border-white/10 py-2 text-sm">
            <input type="checkbox" className="h-5 w-5 shrink-0" checked={pilih.includes(p.id)} onChange={(e) => setPilih(e.target.checked ? [...pilih, p.id] : pilih.filter((i) => i !== p.id))} />
            <BrandLogo brand={p.brand ?? ""} size={22} /><span className="min-w-0 break-words">{p.name}</span>
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <input type="number" min="0" className={`${field} w-28`} placeholder="Qty" value={qty || ""} onChange={(e) => setQty(Number(e.target.value))} />
        <button type="button" className="btn-ink flex-1" disabled={!pilih.length || !(qty > 0)} onClick={() => onTambah(pilih, qty)}>Tambah {pilih.length} baris</button>
      </div>
    </div>
  );
}
