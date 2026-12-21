"use client";
import { useState, type ReactNode } from "react";

/** Bar dibatasi 0–100% hanya secara visual; angka persentase tidak dibatasi. */
export function Bar({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="mx-bar" role="img" aria-label={`${label}: ${pct.toFixed(1)}%`}>
      <i style={{ width: `${Math.max(0, Math.min(pct, 100))}%` }} />
    </div>
  );
}

/** Isi selalu ada di DOM supaya ikut tercetak walau tertutup. */
export function Detail({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`mx-acc ${open ? "is-open" : ""}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {title}<span aria-hidden>{open ? "−" : "+"}</span>
      </button>
      <div className="mx-acc-body">{children}</div>
    </div>
  );
}

export function Facts({ items }: { items: [string, string][] }) {
  return <dl className="mx-facts">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
