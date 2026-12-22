"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useState } from "react";
import { Pick } from "./Pick";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
type T = (p: { head: string[]; rows: React.ReactNode[][] }) => React.ReactNode;
const group = (items: any[], key: (i: any) => string) => {
  const g: Record<string, any[]> = {};
  for (const i of items) if (i.status !== "CANCELLED") (g[key(i)] ??= []).push(i);
  return Object.entries(g);
};
const sum = (a: any[], f: (i: any) => number) => a.reduce((s, i) => s + f(i), 0);
// kuantitas hanya dijumlah bila satuannya sudah valid
const stats = (a: any[]) => {
  const v = a.filter((i) => i.unit);
  const qty = sum(v, (i) => i.qty), done = sum(v, (i) => i.fulfilled);
  return { qty, done, pending: qty - done, rate: qty ? Math.round((done / qty) * 100) + "%" : "-", lost: sum(a, (i) => i.lost ?? 0) };
};

function Bars({ title, data, money }: { title: string; data: [string, number][]; money?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <section className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] space-y-2 p-5"><h2 className="font-medium">{title}</h2>
      {data.map(([k, v]) => <div key={k} className="text-xs">
        <div className="flex justify-between gap-2"><span className="truncate">{k}</span><span>{money ? rp(v) : v}</span></div>
        <div className="h-1.5 rounded bg-slate-400/20"><div className="h-full rounded bg-emerald-500" style={{ width: `${(v / max) * 100}%` }} /></div>
      </div>)}
    </section>
  );
}

export function Dashboard({ items, allocations }: { items: any[]; allocations: any[] }) {
  const ids = new Set(items.filter((i) => i.status !== "CANCELLED").map((i) => i.id));
  const real: Record<string, number> = {};
  for (const a of allocations) if (ids.has(a.itemId)) real[a.date] = (real[a.date] ?? 0) + a.qty;
  const live = items.filter((i) => i.status !== "CANCELLED"), s = stats(live);
  const days = group(live, (i) => i.orderDate).sort().slice(-14);
  const pendingRank = (k: string) => group(live, (i) => `${i[k]} (${i.unit ?? "?"})`).map(([n, a]) => [n, sum(a, (i) => i.pending)] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const kpi = [
    ["Total order", new Set(live.map((i) => i.o.id)).size], ["Nilai order (berharga)", rp(sum(live, (i) => (i.price ?? 0) * i.qty))],
    ["Item terpenuhi", live.filter((i) => i.status === "FULFILLED").length], ["Item pending", live.filter((i) => i.pending > 0).length],
    ["Pemenuhan qty", s.rate], ["Lost Sales", rp(s.lost)],
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">{kpi.map(([k, v]) => <div key={k} className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-4"><p className="lbl">{k}</p><p className="text-2xl font-semibold tabular-nums">{v}</p></div>)}</div>
      <p className="text-xs text-slate-400">Jumlah kuantitas lintas produk memakai satuan dasar masing-masing.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] space-y-2 p-5"><h2 className="font-medium">Order vs realisasi (per tanggal order)</h2>
          {days.map(([d, a]) => { const x = stats(a); return <div key={d} className="text-xs"><div className="flex justify-between"><span>{d}</span><span>{x.done} / {x.qty} ({x.rate})</span></div>
            <div className="h-2 rounded bg-amber-500"><div className="h-full rounded bg-emerald-500" style={{ width: x.rate === "-" ? 0 : x.rate }} /></div></div>; })}
        </section>
        <Bars title="Order harian (qty)" data={days.map(([d, a]) => [d, stats(a).qty])} />
        <Bars title="Realisasi harian (tanggal transaksi)" data={Object.entries(real).sort().slice(-14)} />
        <Bars title="Lost Sales per area" money data={group(live, (i) => i.area).map(([n, a]) => [n, stats(a).lost])} />
        <Bars title="Top 10 toko pending" data={pendingRank("toko")} />
        <Bars title="Top 10 produk belum terpenuhi" data={pendingRank("produk")} />
      </div>
    </div>
  );
}

export function Demand({ items, Table }: { items: any[]; Table: T }) {
  const rows = group(items, (i) => `${i.produk}|${i.unit ?? "?"}`).map(([k, a]) => ({ k: k.split("|"), ...stats(a), toko: new Set(a.map((i) => i.toko)).size })).sort((a, b) => b.lost - a.lost);
  return <section className="space-y-3"><Table head={["Produk", "Satuan", "Order", "Realisasi", "Pending", "Pemenuhan", "Jumlah toko", "Lost Sales"]}
    rows={rows.map((r) => [r.k[0], r.k[1], r.k[1] === "?" ? "-" : r.qty, r.k[1] === "?" ? "-" : r.done, r.k[1] === "?" ? "-" : r.pending, r.rate, r.toko, rp(r.lost)])} /></section>;
}

export function History({ items, data, Table }: { items: any[]; data: any; Table: T }) {
  const [id, setId] = useState("");
  const mine = items.filter((i) => i.customerId === id), s = stats(mine.filter((i) => i.status !== "CANCELLED"));
  const name = (p: string) => data.products.find((x: any) => x.id === p)?.name ?? "?";
  const prices = data.sales.filter((x: any) => x.customerId === id && x.unit && x.qty > 0 && x.amount > 0).sort((a: any, b: any) => b.date.localeCompare(a.date)).slice(0, 200);
  return (
    <section className="space-y-4">
      <Pick options={data.customers} value={id} onPick={setId} placeholder="Pilih toko" />
      {id && <>
        <p className="text-sm">Order {s.qty} · Realisasi {s.done} · Pending {s.pending} · Pemenuhan {s.rate} · Potensi {rp(s.lost)}</p>
        <Table head={["Tanggal", "Produk", "Order", "Realisasi", "Sisa", "Harga", "Potensi"]} rows={mine.map((i) => [i.orderDate, i.produk, `${i.qty} ${i.unit ?? ""}`,
          data.allocations.filter((a: any) => a.itemId === i.id).map((a: any) => `${a.date}: ${a.qty}`).join(", ") || "-", i.pending, i.price == null ? "-" : rp(i.price), i.lost == null ? "-" : rp(i.lost)])} />
        <h2 className="font-medium">Histori harga (toko dengan order)</h2>
        <Table head={["Tanggal", "Produk", "Qty", "Harga satuan"]} rows={prices.map((x: any) => [x.date, name(x.productId), `${x.qty} ${x.unit}`, rp(x.amount / x.qty)])} />
      </>}
    </section>
  );
}

export function downloadCsv(rows: (string | number | null)[][]) {
  // awalan ' mencegah teks dibaca sebagai rumus oleh Excel
  const cell = (v: unknown) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  a.download = "order.csv"; a.click(); URL.revokeObjectURL(a.href);
}
