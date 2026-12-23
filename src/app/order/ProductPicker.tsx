"use client";
import { useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { norm } from "@/lib/order/engine";

type Produk = { id: string; name: string; brand?: string };

/** Daftar pilihan ada di bawah teks pesanan (bukan melayang), jadi tidak menutupinya. */
export function ProductPicker({ products, raw, value, onPick }: { products: Produk[]; raw: string; value: string; onPick: (id: string) => void }) {
  const [cari, setCari] = useState("");
  const [ganti, setGanti] = useState(false);
  const dipilih = products.find((p) => p.id === value);
  if (dipilih && !ganti) return (
    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2 text-sm">
      <BrandLogo brand={dipilih.brand ?? ""} size={28} /><span className="min-w-0 flex-1 whitespace-normal break-words leading-snug">{dipilih.name}</span>
      <button type="button" className="shrink-0 rounded-full px-3 py-1 text-xs underline" onClick={() => { setGanti(true); setCari(""); }}>Ganti</button>
    </div>
  );
  // tanpa ketikan: urutkan menurut jumlah kata pesan yang cocok
  const kata = norm(cari || raw.replace(/\d+\s*(pcs|sak|zak|dus|box|karton)?\s*$/i, "")).split(" ").filter((k) => k.length > 1);
  const hasil = products
    .map((p) => ({ p, skor: kata.filter((k) => norm(`${p.brand ?? ""} ${p.name}`).includes(k)).length }))
    .filter((x) => (cari ? x.skor === kata.length : x.skor > 0))
    .sort((a, b) => b.skor - a.skor || a.p.name.localeCompare(b.p.name));
  return (
    <div className="space-y-1.5">
      <input className="h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm outline-none focus:border-indigo-400/60" placeholder="🔍 Cari varian lain…" aria-label={`Cari produk untuk ${raw}`} value={cari} onChange={(e) => setCari(e.target.value)} />
      <ul className="max-h-80 divide-y divide-white/10 overflow-y-auto rounded-xl border border-white/10">
        {hasil.slice(0, 30).map(({ p }) => (
          <li key={p.id}><button type="button" className="flex w-full items-center gap-2 px-2 py-2.5 text-left text-sm hover:bg-slate-500/10" onClick={() => { onPick(p.id); setGanti(false); }}><BrandLogo brand={p.brand ?? ""} size={22} /><span className="min-w-0 flex-1 whitespace-normal break-words leading-snug">{p.name}</span></button></li>
        ))}
        {!hasil.length && <li className="p-3 text-center text-xs text-slate-400">Tidak ada yang cocok. Ketik kata lain.</li>}
      </ul>
    </div>
  );
}
