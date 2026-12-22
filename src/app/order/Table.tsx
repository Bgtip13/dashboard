"use client";
import { useState } from "react";
import DataTable, { type Column } from "@/components/DataTable";
import { FilterSearch } from "@/components/FilterBar";

type Row = React.ReactNode[];
const text = (c: React.ReactNode) => (typeof c === "string" || typeof c === "number" ? String(c) : "");
const value = (c: React.ReactNode) => (typeof c === "number" ? c : text(c).startsWith("Rp") ? Number(text(c).slice(2).replace(/\./g, "")) : text(c));

/** Tabel bergaya sama dengan tab lain: cari dan sortir. */
export function Table({ head, rows }: { head: string[]; rows: Row[] }) {
  const [find, setFind] = useState("");
  const found = rows.filter((r) => !find || r.some((c) => text(c).toLowerCase().includes(find.toLowerCase())));
  const columns: Column<{ i: number; r: Row }>[] = head.map((h, n) => ({
    key: `${n}`, header: h, cell: ({ r }) => r[n],
    sortValue: h && rows.some((r) => text(r[n])) ? ({ r }) => value(r[n]) : undefined,
  }));
  return (
    <DataTable density="compact" columns={columns} rows={found.slice(0, 300).map((r) => ({ r, i: rows.indexOf(r) }))} rowKey={(x) => `${x.i}`}
      toolbar={<FilterSearch value={find} onChange={setFind} placeholder="🔍 Cari di tabel…" />}
      toolbarRight={<span>{found.length > 300 ? `300 dari ${found.length} baris` : `${found.length} baris`}</span>} />
  );
}
