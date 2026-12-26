"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- baris order */
import { useState } from "react";
import { Ikon } from "./Ikon";
import { ProductPicker } from "./ProductPicker";
import { Varian } from "./Varian";

let urut = 0;
export const barisBaru = (isi: Record<string, any> = {}) => ({ key: `l-${Date.now()}-${++urut}`, name: "", raw: "", qty: null, unit: null, productId: "", match: { suggestions: [], status: "MANUAL" }, ...isi });
export const kurangBaris = (l: any) => (!l.productId && !l.mix) || !(l.qty > 0);
const field = "h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-base outline-none";

/** Satu modul untuk Input, Edit, dan Revisi. */
export function LineEditor({ lines, setLines, products, cek, idPrefix = "baris" }: { lines: any[]; setLines: (f: (l: any[]) => any[]) => void; products: any[]; cek?: boolean; idPrefix?: string }) {
  const [varian, setVarian] = useState("");
  const edit = (key: string, patch: object) => setLines((l) => l.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const sisip = (key: string, baru: any[], ganti = false) => setLines((l) => { const n = l.findIndex((x) => x.key === key); return [...l.slice(0, ganti ? n : n + 1), ...baru, ...l.slice(n + 1)]; });
  const nama = (l: any) => products.find((p) => p.id === l.productId)?.name ?? "\uffff";
  return (
    <div className="space-y-2">
      {lines.length > 1 && <div className="flex justify-end"><button type="button" className="btn-ghost text-xs" onClick={() => setLines((l) => [...l].sort((a, b) => nama(a).localeCompare(nama(b))))}>Urutkan A–Z</button></div>}
      {lines.map((l, n) => {
        const salah = cek && kurangBaris(l);
        return (
          <div key={l.key} id={`${idPrefix}-${n}`} className={`space-y-2 rounded-2xl border p-3 ${salah ? "border-rose-500 ring-2 ring-rose-500/40" : l.mix && !l.productId ? "border-amber-500" : "border-white/10"}`}>
            {salah && <p role="alert" className="text-xs font-semibold text-rose-500">⚠ {[!l.productId && !l.mix && "Pilih nama barang", !(l.qty > 0) && "Isi qty"].filter(Boolean).join(" · ")}</p>}
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 break-words font-semibold">{n + 1}. {l.raw && l.raw !== "(manual)" ? l.raw : "Baris tambahan"}</p>
              <Ikon nama="hapus" label="Hapus baris" bahaya onClick={() => { if (window.confirm("Hapus baris ini?")) setLines((x) => x.filter((y) => y.key !== l.key)); }} />
            </div>
            <div className="space-y-2 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-4 lg:space-y-0">
              <div className="space-y-2">
                {l.mix ? <input aria-label="Keterangan mix" className={`${field} w-full`} placeholder="Contoh: Pasir Junior 25L" value={l.label ?? ""} onChange={(e) => edit(l.key, { label: e.target.value })} />
                  : <ProductPicker products={products} raw={l.name || l.raw || ""} value={l.productId} onPick={(productId) => edit(l.key, { productId })} />}
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={!!l.mix} onChange={(e) => edit(l.key, { mix: e.target.checked, label: l.label || l.name || l.raw, productId: e.target.checked ? "" : l.productId })} />Mix varian (direvisi setelah faktur)</label>
              </div>
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm">Qty<input type="number" min="0" className={`${field} w-28`} value={l.qty ?? ""} onChange={(e) => edit(l.key, { qty: Number(e.target.value) })} /></label>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Ikon nama="baris" label="Tambah baris di bawah" onClick={() => sisip(l.key, [barisBaru()])} />
                  <Ikon nama="varian" label="Tambah semua varian" onClick={() => setVarian(l.key)} />
                </div>
              </div>
            </div>
            {varian === l.key && <Varian products={products} onTutup={() => setVarian("")} onTambah={(ids, qty) => {
              // kartu asal yang belum diisi digantikan oleh variannya
              sisip(l.key, ids.map((productId) => barisBaru({ raw: l.raw, qty, productId })), !l.productId && !l.id);
              setVarian("");
            }} />}
          </div>
        );
      })}
      <button type="button" className="btn-ghost" onClick={() => setLines((l) => [...l, barisBaru()])}>+ Baris</button>
    </div>
  );
}
