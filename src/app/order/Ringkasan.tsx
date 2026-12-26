"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import Icn from "@/components/Icn";
import { ambilPending } from "./data";
import { estimasi, rp } from "./Nilai";

export const panel = "relative overflow-hidden rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-5";
const sum = (a: any[], f: (i: any) => number) => a.reduce((s, i) => s + f(i), 0);

export function Kosong({ icon, judul, teks }: { icon: string; judul: string; teks: string }) {
  return <div className={`${panel} py-10 text-center`}><Icn e={icon} className="mx-auto h-9 w-9 opacity-50" /><p className="mt-3 font-semibold">{judul}</p><p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">{teks}</p></div>;
}

export function Ringkasan({ lists, versi, onBuka }: { lists: any; versi: string; onBuka: (tab: string) => void }) {
  const [data, setData] = useState<any>(null);
  const [galat, setGalat] = useState("");
  useEffect(() => {
    let aktif = true;
    ambilPending().then((j) => {
      if (aktif) setData(j);
    }).catch((e) => { if (aktif) setGalat(e.message); });
    return () => { aktif = false; };
  }, [versi]);
  if (galat) return <Kosong icon="⚠️" judul="Ringkasan gagal dimuat" teks={galat} />;
  if (!data) return <div className={`${panel} h-48 animate-pulse`} aria-label="Memuat ringkasan" />;
  const items: any[] = data.items;
  if (!items.length) return <Kosong icon="📋" judul="Belum ada order" teks="Masukkan pesanan WhatsApp lewat tab Input." />;

  const total = sum(items, (i) => (i.estimasi ? 0 : i.price ?? 0) * i.qty), jadi = sum(items, (i) => (i.estimasi ? 0 : i.price ?? 0) * i.fulfilled), belum = sum(items, (i) => (i.estimasi ? 0 : i.price ?? 0) * i.pending);
  const qty = sum(items, (i) => i.qty), persen = qty ? (sum(items, (i) => i.fulfilled) / qty) * 100 : 0;
  const kurang = items.filter((i) => i.pending > 0);
  const nama = new Map<string, string>(lists.customers.map((c: any) => [c.id, c.name]));
  const toko = [...new Set<string>(kurang.map((i) => i.customerId))].map((id) => ({ id, nilai: sum(kurang.filter((i) => i.customerId === id), (i) => (i.price ?? 0) * i.pending) })).sort((a, b) => b.nilai - a.nilai).slice(0, 5);
  const kartu = [["Order", "🧾", data.orders.filter((o: any) => o.status !== "CANCELLED").length], ["Toko", "🏪", new Set(items.map((i) => i.customerId)).size], ["Barang belum", "📦", kurang.length], ["Qty belum", "⏳", sum(kurang, (i) => i.pending)]] as const;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}>
        <p className="text-sm">Pemenuhan order (qty)</p>
        <p className="mt-1 text-5xl font-semibold tabular-nums">{persen.toFixed(1)}<span className="text-xl">%</span></p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-500/20"><motion.div className="h-full bg-emerald-500" initial={{ width: 0 }} animate={{ width: `${persen}%` }} /></div>
        {([["Total order", total, ""], ["Terealisasi", jadi, "text-emerald-600"], ["Belum", belum, "text-amber-600"]] as const).map(([k, v, w]) => <div key={k} className="mt-2 flex justify-between border-b border-white/10 pb-2 text-sm"><span className="lbl">{k}</span><span className={`font-semibold tabular-nums ${w}`}>{rp(v)}</span></div>)}
        {estimasi(items) > 0 && <p className="mt-2 text-xs text-sky-600">Ditambah estimasi belum terpenuhi {rp(estimasi(items))} (toko belum pernah beli barangnya).</p>}
      </section>
      <div className="grid grid-cols-2 gap-3">
        {kartu.map(([k, icon, v]) => <div key={k} className={panel}><div className="flex items-start justify-between"><p className="lbl">{k}</p><Icn e={icon} className="h-4 w-4 opacity-40" /></div><p className="mt-2 text-3xl font-semibold tabular-nums">{v.toLocaleString("id-ID")}</p></div>)}
      </div>
      <section className={`${panel} lg:col-span-2`}>
        <div className="flex items-center justify-between"><h2 className="font-semibold">Toko paling banyak belum terpenuhi</h2><button className="text-sm underline" onClick={() => onBuka("pending")}>Lihat semua</button></div>
        {!toko.length && <p className="mt-3 text-sm text-slate-400">Semua order sudah terpenuhi.</p>}
        {toko.map((t, n) => <div key={t.id} className="mt-3"><div className="flex justify-between gap-3 text-sm"><span className="min-w-0 break-words">{n + 1}. {nama.get(t.id) ?? "?"}</span><span className="shrink-0 font-semibold tabular-nums">{rp(t.nilai)}</span></div><div className="mt-1 h-1.5 rounded-full bg-slate-500/20"><div className="h-full rounded-full bg-amber-500" style={{ width: `${toko[0].nilai ? (t.nilai / toko[0].nilai) * 100 : 0}%` }} /></div></div>)}
      </section>
    </div>
  );
}
