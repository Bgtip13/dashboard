"use client";
import { useState, type ReactNode } from "react";

/** Panel yang bisa diminimize. Header selalu tampil; isi (grafik) hanya muncul saat dibuka. */
export default function Collapsible({ title, meta, defaultOpen = false, children }: {
  title: ReactNode; meta?: ReactNode; defaultOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-5">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex w-full flex-wrap items-baseline justify-between gap-2 text-left">
        <span className="lbl">{title}</span>
        <span className="flex items-center gap-3 text-[0.8rem] text-slate-500">
          {meta}
          <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-[0.75rem] font-medium text-slate-300">{open ? "Sembunyikan ▴" : "Tampilkan ▾"}</span>
        </span>
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}
