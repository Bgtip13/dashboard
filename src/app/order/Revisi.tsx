"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import { norm } from "@/lib/order/engine";
import { buangCache } from "./data";
import { tgl } from "./DateInput";
import { Kosong, panel } from "./Ringkasan";

function Kartu({ item, onSelesai, onPesan }: { item: any; onSelesai: () => void; onPesan: (t: string, g?: boolean) => void }) {
  const [pilih, setPilih] = useState<Record<string, number>>({});
  const [cari, setCari] = useState("");
  const [sisakan, setSisakan] = useState(true);
  const [proses, setProses] = useState(false);
  const total = Object.values(pilih).reduce((a, b) => a + b, 0);
  const kata = norm(item.label).split(" ").filter((k) => k.length > 2);
  const skor = (s: any) => kata.filter((k) => norm(s.name).includes(k)).length;
  const daftar = item.sales.filter((s: any) => norm(cari).split(" ").every((k) => norm(s.name).includes(k))).sort((a: any, b: any) => skor(b) - skor(a) || a.date.localeCompare(b.date));
  const simpan = async () => {
    setProses(true);
    try {
      const r = await fetch("/api/order/revisi", { method: "POST", body: JSON.stringify({ itemId: item.id, sisakan, picks: Object.entries(pilih).map(([saleId, qty]) => ({ saleId, qty })) }) });
      if (!r.ok) throw new Error((await r.json()).error);
      buangCache(); onPesan("Order sudah direvisi sesuai faktur."); onSelesai();
    } catch (e) { onPesan((e as Error).message, true); }
    setProses(false);
  };
  return (
    <section className={`${panel} space-y-2`}>
      <p className="break-words font-semibold">{item.label} · {item.qty}</p>
      {!item.sales.length ? <p className="text-sm text-amber-600">Faktur belum ada di data penjualan. Tekan Sinkron setelah admin membuatnya.</p> : <>
        <input className="h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-base outline-none" placeholder="🔍 Cari barang di faktur toko ini…" value={cari} onChange={(e) => setCari(e.target.value)} />
        <div className="max-h-72 overflow-y-auto">
          {daftar.map((s: any) => (
            <label key={s.id} className="flex items-center gap-2 border-b border-white/10 py-2 text-sm">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={s.id in pilih} onChange={(e) => setPilih((p) => { const n = { ...p }; if (e.target.checked) n[s.id] = s.sisa; else delete n[s.id]; return n; })} />
              <span className="min-w-0 flex-1 break-words">{s.name}<span className="block text-xs text-slate-400">{tgl(s.date)} · tersedia {s.sisa}</span></span>
              {s.id in pilih && <input type="number" min="0" max={s.sisa} aria-label="Qty" className="h-10 w-20 rounded-lg border border-white/10 bg-white/5 px-2" value={pilih[s.id] || ""} onChange={(e) => setPilih({ ...pilih, [s.id]: Math.min(s.sisa, Number(e.target.value)) })} />}
            </label>
          ))}
        </div>
        <p className="text-sm">Dipilih <b>{total}</b> dari {item.qty}</p>
        {total > 0 && total < item.qty && <label className="flex gap-2 text-sm"><input type="checkbox" checked={sisakan} onChange={(e) => setSisakan(e.target.checked)} />Sisa {item.qty - total} tetap menunggu</label>}
        <button className="btn-ink w-full" disabled={!total || proses} onClick={simpan}>{proses ? "Menyimpan…" : "Simpan revisi"}</button>
      </>}
    </section>
  );
}

export function Revisi({ lists, versi, onPesan }: { lists: any; versi: string; onPesan: (t: string, g?: boolean) => void }) {
  const [items, setItems] = useState<any[] | null>(null);
  const [ulang, setUlang] = useState(0);
  const [buka, setBuka] = useState("");
  useEffect(() => {
    let aktif = true;
    fetch("/api/order/revisi").then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (aktif) setItems(j.items);
    }).catch((e) => { if (aktif) { setItems([]); onPesan(e.message, true); } });
    return () => { aktif = false; };
  }, [versi, ulang]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items) return <div className={`${panel} h-32 animate-pulse`} />;
  if (!items.length) return <Kosong icon="✅" judul="Tidak ada yang perlu direvisi" teks="Barang yang ditandai Mix di tab Input akan muncul di sini." />;
  const orders = [...new Set<string>(items.map((i) => i.order.id))];
  return (
    <div className="space-y-3">
      <p className="rounded-2xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm"><b className="text-xl">{items.length}</b> barang di <b>{orders.length}</b> order perlu direvisi</p>
      {orders.map((id) => {
        const g = items.filter((i) => i.order.id === id), o = g[0].order;
        const toko = lists.customers.find((c: any) => c.id === o.customer_id)?.name ?? "?";
        return (
          <div key={id} className="space-y-2">
            <button className={`${panel} flex w-full items-center justify-between gap-3 text-left`} aria-expanded={buka === id} onClick={() => setBuka(buka === id ? "" : id)}>
              <span className="min-w-0"><span className="block break-words font-semibold">{toko}</span><span className="block text-xs text-slate-400">Order {tgl(o.order_date)} · {o.order_number}</span></span>
              <span className="shrink-0 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold">{g.length} revisi {buka === id ? "▴" : "▾"}</span>
            </button>
            {buka === id && <>
              <div className="rounded-xl bg-slate-500/10 p-3"><p className="text-xs text-slate-400">Pesan WhatsApp</p><p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-sm">{o.raw_message}</p></div>
              {g.map((i) => <Kartu key={`${i.id}-${i.qty}`} item={i} onSelesai={() => setUlang((n) => n + 1)} onPesan={onPesan} />)}
            </>}
          </div>
        );
      })}
    </div>
  );
}
