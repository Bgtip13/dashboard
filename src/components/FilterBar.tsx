"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

/** Pembungkus baris filter — satu gaya di semua halaman */
export function FilterBar({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`m-filter flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[1.6rem] border border-white/10 bg-white/[0.03] p-4 ${className}`}>
      {children}
    </div>
  );
}

/** Grup filter dengan label kecil di kiri, supaya jelas apa yang sedang difilter */
export function FilterGroup({ label, children, grow = false }: {
  label?: string; children: React.ReactNode; grow?: boolean;
}) {
  return (
    <div className={`m-fgroup flex min-w-0 items-center gap-2 ${grow ? "flex-1" : ""}`}>
      {label && <span className="shrink-0 text-[0.75rem] uppercase tracking-wider text-slate-500">{label}</span>}
      {children}
    </div>
  );
}

export interface PillItem<T extends string> {
  key: T;
  label: React.ReactNode;
  hint?: string;
}

/** Pill filter bersama (dipakai untuk area, periode, transaksi, alasan) */
export function FilterPills<T extends string>({
  items, value, onChange, id, size = "md", className = "",
}: {
  items: readonly PillItem<T>[];
  value: T;
  onChange: (v: T) => void;
  /** layoutId harus unik per grup pill di satu halaman */
  id: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const pad = size === "sm" ? "px-4 py-2 text-sm" : "px-5 py-2 text-base";
  return (
    <div className={`m-pills flex flex-wrap items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1 ${className}`}>
      {items.map((it) => {
        const active = it.key === value;
        return (
          <button key={it.key} onClick={() => onChange(it.key)} title={it.hint}
            className={`relative rounded-full ${pad} font-medium transition-colors ${active ? "text-indigo-200" : "text-slate-400 hover:text-slate-200"}`}>
            {active && (
              <motion.span layoutId={id} transition={{ type: "spring", stiffness: 400, damping: 30 }}
                className="absolute inset-0 rounded-full bg-indigo-500/30 ring-1 ring-indigo-400/50" />
            )}
            <span className="relative flex items-center gap-1.5">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Select dengan gaya seragam */
export function FilterSelect({ value, onChange, children, className = "", title }: {
  value: string | number;
  onChange: (v: string) => void;
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} title={title}
      className={`h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-slate-200 outline-none transition-colors hover:border-white/20 focus:border-indigo-400/60 [&>option]:bg-slate-900 ${className}`}>
      {children}
    </select>
  );
}

/** Input pencarian dengan gaya seragam */
export function FilterSearch({ value, onChange, placeholder, className = "" }: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
      className={`h-11 min-w-56 flex-1 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm text-slate-200 outline-none transition-colors placeholder:text-slate-500 focus:border-indigo-400/60 ${className}`} />
  );
}

export interface MultiOption { value: string; label?: string; count?: number }

/** Filter multi-pilih (centang) dengan gaya seragam. Kosong = semua. Opsi bersifat dinamis (diatur pemanggil). */
export function FilterMulti({ label, values, onChange, options, className = "", empty = "Semua" }: {
  label: string; values: string[]; onChange: (v: string[]) => void; options: MultiOption[]; className?: string; empty?: string;
}) {
  const [open, setOpen] = useState(false);
  const [cari, setCari] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  const shown = options.filter((o) => (o.label ?? o.value).toLowerCase().includes(cari.toLowerCase()));
  const toggle = (v: string) => onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  const summary = values.length === 0 ? empty : values.length <= 2 ? values.join(", ") : `${values.length} dipilih`;
  return (
    <div ref={box} className={`relative ${className}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} title={label} aria-expanded={open}
        className="flex h-11 max-w-[15rem] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-slate-200 outline-none transition-colors hover:border-white/20 focus:border-indigo-400/60">
        <span className="shrink-0 text-slate-500">{label}:</span>
        <span className={`truncate ${values.length ? "font-semibold" : ""}`}>{summary}</span>
        <span className="shrink-0 text-xs text-slate-500">▾</span>
      </button>
      {open && (
        <div className="absolute left-0 top-12 z-40 w-64 rounded-2xl border border-white/10 bg-[var(--pop-bg)] p-2 shadow-xl">
          {options.length > 7 && (
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari…"
              className="mb-2 h-9 w-full rounded-lg border border-white/10 bg-white/5 px-2.5 text-sm outline-none" />
          )}
          <div className="max-h-64 overflow-y-auto">
            {shown.length === 0 && <p className="px-2 py-3 text-center text-sm text-slate-500">Tidak ada opsi</p>}
            {shown.map((o) => (
              <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-white/10">
                <input type="checkbox" checked={values.includes(o.value)} onChange={() => toggle(o.value)} className="h-4 w-4 accent-[var(--lime-deep)]" />
                <span className="min-w-0 flex-1 truncate">{o.label ?? o.value}</span>
                {o.count !== undefined && <span className="text-xs tabular-nums text-slate-500">{o.count}</span>}
              </label>
            ))}
          </div>
          <div className="mt-2 flex justify-between border-t border-white/10 pt-2 text-sm">
            <button type="button" onClick={() => onChange([])} className="rounded-lg px-2 py-1 text-slate-400 hover:text-slate-200">Reset</button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2 py-1 font-semibold">Selesai</button>
          </div>
        </div>
      )}
    </div>
  );
}
