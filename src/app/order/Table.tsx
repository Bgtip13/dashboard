"use client";
import { useState } from "react";

// "Rp1.000" diurutkan sebagai angka
const value = (c: unknown) => (typeof c === "string" && c.startsWith("Rp") ? Number(c.slice(2).replace(/\./g, "")) : c);

/** Tabel dengan urutkan (klik judul) dan 25 baris per halaman. */
export function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  const [sort, setSort] = useState<[number, number]>([-1, 1]);
  const [page, setPage] = useState(0);
  if (!rows.length) return <p className="py-4 text-sm text-slate-400">Belum ada data.</p>;
  const [col, dir] = sort;
  const sorted = col < 0 ? rows : [...rows].sort((a, b) => {
    const x = value(a[col]), y = value(b[col]);
    return dir * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "id", { numeric: true }));
  });
  const pages = Math.ceil(rows.length / 25), now = Math.min(page, pages - 1);
  return (
    <div>
      <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm">
        <thead><tr>{head.map((h, i) => <th key={h + i} className="cursor-pointer p-2" onClick={() => setSort([i, col === i ? -dir : 1])}>{h}{col === i ? (dir > 0 ? " ↑" : " ↓") : ""}</th>)}</tr></thead>
        <tbody>{sorted.slice(now * 25, now * 25 + 25).map((r, i) => <tr key={i} className="border-t border-slate-400/20">{r.map((c, j) => <td key={j} className="p-2">{c}</td>)}</tr>)}</tbody>
      </table></div>
      {pages > 1 && <div className="flex items-center gap-3 pt-2 text-sm">
        <button disabled={now === 0} onClick={() => setPage(now - 1)}>← Sebelumnya</button>{now + 1}/{pages}
        <button disabled={now === pages - 1} onClick={() => setPage(now + 1)}>Berikutnya →</button>
      </div>}
    </div>
  );
}
