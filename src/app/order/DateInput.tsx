"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const isoHari = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/** Kalender buatan sendiri, serasi dengan kalender di menu Produk. */
function Kalender({ value, onPick, onTutup }: { value: string; onPick: (iso: string) => void; onTutup: () => void }) {
  const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const awal = value || hariIni;
  const [idx, setIdx] = useState(+awal.slice(0, 4) * 12 + +awal.slice(5, 7) - 1);
  const y = Math.floor(idx / 12), m = idx % 12;
  const kosong = new Date(Date.UTC(y, m, 1)).getUTCDay(), jumlah = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onTutup(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onTutup]);
  const panah = "flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10";
  return createPortal(
    <div className="fixed inset-0 z-[200] grid place-items-center bg-black/40 p-4" onClick={onTutup}>
      <div role="dialog" aria-label="Kalender" className="pop-panel w-full max-w-[22rem] rounded-2xl border border-white/10 p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <button type="button" aria-label="Bulan sebelumnya" className={panah} onClick={() => setIdx(idx - 1)}>◀</button>
          <b>{BULAN[m]} {y}</b>
          <button type="button" aria-label="Bulan berikutnya" className={panah} onClick={() => setIdx(idx + 1)}>▶</button>
        </div>
        <div className="grid grid-cols-7 place-items-center gap-y-1 text-sm">
          {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((h) => <span key={h} className="py-1 text-xs text-slate-500">{h}</span>)}
          {Array.from({ length: kosong }, (_, i) => <span key={`k${i}`} />)}
          {Array.from({ length: jumlah }, (_, i) => {
            const t = isoHari(y, m, i + 1);
            return <button key={t} type="button" aria-label={tgl(t)} aria-pressed={t === value} onClick={() => onPick(t)}
              className={`h-10 w-10 rounded-full tabular-nums ${t === value ? "bg-indigo-500 font-semibold text-white" : "hover:bg-white/15"} ${t === hariIni ? "ring-1 ring-cyan-400/70" : ""}`}>{i + 1}</button>;
          })}
        </div>
        <div className="mt-2 flex justify-between border-t border-white/10 pt-2">
          <button type="button" className="btn-ghost" onClick={() => onPick(hariIni)}>Hari ini</button>
          <button type="button" className="btn-ghost" onClick={onTutup}>Tutup</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export const tgl = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");

/** Isian tanggal dd/mm/yyyy, tidak mengikuti format bahasa browser. */
export function DateInput({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const [text, setText] = useState(() => tgl(value));
  const [buka, setBuka] = useState(false);
  const tombol = useRef<HTMLButtonElement>(null);
  const tutup = () => { setBuka(false); tombol.current?.focus(); };
  const ketik = (raw: string) => {
    const d = raw.replace(/\D/g, "").slice(0, 8);
    setText([d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/"));
    const iso = `${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}`, t = new Date(`${iso}T00:00:00Z`);
    onChange(d.length === 8 && !Number.isNaN(t.getTime()) && t.toISOString().startsWith(iso) ? iso : "");
  };
  return (
    <span className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 text-sm">
      <input className="w-28 bg-transparent outline-none" inputMode="numeric" placeholder="dd/mm/yyyy" aria-label="Tanggal order" value={text} onChange={(e) => ketik(e.target.value)} />
      <button ref={tombol} type="button" aria-label="Pilih dari kalender" onClick={() => setBuka(true)}>📅</button>
      {buka && <Kalender value={value} onTutup={tutup} onPick={(t) => { setText(tgl(t)); onChange(t); tutup(); }} />}
    </span>
  );
}
