"use client";
import { useState } from "react";

export const tgl = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");

/** Isian tanggal dd/mm/yyyy, tidak mengikuti format bahasa browser. */
export function DateInput({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const [text, setText] = useState(() => tgl(value));
  const ketik = (raw: string) => {
    const d = raw.replace(/\D/g, "").slice(0, 8);
    setText([d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/"));
    const iso = `${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}`, t = new Date(`${iso}T00:00:00Z`);
    onChange(d.length === 8 && !Number.isNaN(t.getTime()) && t.toISOString().startsWith(iso) ? iso : "");
  };
  return (
    <span className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 text-sm">
      <input className="w-28 bg-transparent outline-none" inputMode="numeric" placeholder="dd/mm/yyyy" aria-label="Tanggal order" value={text} onChange={(e) => ketik(e.target.value)} />
      <span className="relative">📅
        <input type="date" aria-label="Pilih dari kalender" className="absolute inset-0 opacity-0" value={value}
          onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => { setText(tgl(e.target.value)); onChange(e.target.value); }} />
      </span>
    </span>
  );
}
