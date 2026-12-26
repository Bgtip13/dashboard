"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import { FilterPills } from "@/components/FilterBar";
import { sebelumnya, total } from "@/lib/order/laporan";
import { ambilPending } from "./data";
import { DateInput, tgl } from "./DateInput";
import { rp } from "./Nilai";
import { panel } from "./Ringkasan";

const hari = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const DIMENSI = ["alasan", "kategori", "merek", "produk", "toko", "area"];

export function Laporan({ lists, versi }: { lists: any; versi: string }) {
  const [data, setData] = useState<any>(null);
  const [dari, setDari] = useState(() => `${hari().slice(0, 8)}01`);
  const [sampai, setSampai] = useState(hari);
  const [dim, setDim] = useState("alasan");
  const [luar, setLuar] = useState<{ qty: number; amount: number } | null>(null);
  useEffect(() => {
    let aktif = true;
    ambilPending().then((j) => { if (aktif) setData(j); }).catch(() => { if (aktif) setData({ items: [] }); });
    return () => { aktif = false; };
  }, [versi]);
  useEffect(() => {
    if (!dari || !sampai) return;
    let aktif = true;
    fetch(`/api/order/luar?dari=${dari}&sampai=${sampai}`).then(async (r) => { if (aktif) setLuar(r.ok ? await r.json() : null); }).catch(() => {});
    return () => { aktif = false; };
  }, [dari, sampai, versi]);
  if (!data) return <div className={`${panel} h-32 animate-pulse`} />;

  const produk = new Map<string, any>(lists.products.map((p: any) => [p.id, p]));
  const toko = new Map<string, any>(lists.customers.map((c: any) => [c.id, c]));
  const items: any[] = data.items.map((i: any) => ({ ...i, alasan: i.pending > 0 ? i.catatan || "Belum ada alasan" : null, kategori: produk.get(i.productId)?.category || "Tanpa kategori", merek: produk.get(i.productId)?.brand || "Tanpa merek", produk: produk.get(i.productId)?.name ?? i.label, toko: toko.get(i.customerId)?.name ?? "?", area: toko.get(i.customerId)?.area || "-" }));
  const [d0, s0] = dari && sampai ? sebelumnya(dari, sampai) : ["", ""];
  const kini = items.filter((i) => i.orderDate >= dari && i.orderDate <= sampai), lalu = items.filter((i) => i.orderDate >= d0 && i.orderDate <= s0);
  const a = total(kini), b = total(lalu);
  const grup = [...new Set(kini.concat(lalu).map((i) => i[dim]).filter(Boolean))].map((k) => ({ k: String(k), a: total(kini.filter((i) => i[dim] === k)), b: total(lalu.filter((i) => i[dim] === k)) }))
    .filter((g) => g.a.pending || g.b.pending).sort((x, y) => y.a.hilang - x.a.hilang || y.a.pending - x.a.pending);
  const beda = (x: number, y: number) => (x === y ? "tetap" : `${x > y ? "▲" : "▼"} ${Math.abs(x - y).toLocaleString("id-ID", { maximumFractionDigits: 1 })}`);
  const kartu = [["Order WhatsApp (qty)", a.order, b.order], ["Realisasi (qty)", a.realisasi, b.realisasi], ["Pending (qty)", a.pending, b.pending], ["Pemenuhan %", a.persen, b.persen]] as const;

  return (
    <div className="space-y-3">
      <div className="grid w-full grid-cols-2 gap-2 text-xs sm:w-fit"><label className="space-y-1">Dari<br /><DateInput value={dari} onChange={setDari} /></label><label className="space-y-1">Sampai<br /><DateInput value={sampai} onChange={setSampai} /></label></div>
      <p className="text-xs text-slate-400">Dibandingkan dengan {tgl(d0)} – {tgl(s0)}</p>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{kartu.map(([l, x, y]) => <div key={l} className={panel}><p className="lbl">{l}</p><p className="text-2xl font-semibold tabular-nums">{x.toLocaleString("id-ID", { maximumFractionDigits: 1 })}</p><p className="text-xs text-slate-400">{beda(x, y)}</p></div>)}</div>
      <div className={panel}>
        <p className="text-sm">Potensi tidak terpenuhi <b className="text-amber-600">{rp(a.hilang)}</b> ({beda(a.hilang, b.hilang)}), termasuk harga estimasi.</p>
        <p className="mt-1 text-sm">Di Luar Order WhatsApp: {luar ? <><b>{luar.qty.toLocaleString("id-ID")}</b> qty · <b>{rp(luar.amount)}</b></> : "belum tersedia (jalankan SQL 009)"}</p>
      </div>
      <FilterPills id="lap-dim" size="sm" className="w-fit max-w-full" value={dim} onChange={setDim} items={DIMENSI.map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1) }))} />
      <div className={panel}>
        {!grup.length && <p className="text-sm text-slate-400">Tidak ada pending pada kedua periode.</p>}
        {grup.slice(0, 100).map((g) => <div key={g.k} className="flex justify-between gap-3 border-b border-white/10 py-2 text-sm last:border-0"><span className="min-w-0 break-words">{g.k}</span><span className="shrink-0 text-right tabular-nums">{g.a.pending} qty · {rp(g.a.hilang)}<span className="block text-xs text-slate-400">{beda(g.a.pending, g.b.pending)}</span></span></div>)}
      </div>
    </div>
  );
}
