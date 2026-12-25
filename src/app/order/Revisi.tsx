"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import { norm } from "@/lib/order/engine";
import { buangCache } from "./data";
import { tgl } from "./DateInput";
import { Kosong, panel } from "./Ringkasan";

function Kartu({ item, toko, onSelesai, onPesan }: { item: any; toko: string; onSelesai: () => void; onPesan: (t: string, g?: boolean) => void }) {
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
      <p className="font-semibold">{toko}</p>
      <p className="text-sm">{item.label} · <b>{item.qty}</b> <span className="text-xs text-slate-400">(order {tgl(item.order.order_date)})</span></p>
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
  return <div className="space-y-3">{items.map((i) => <Kartu key={`${i.id}-${i.qty}`} item={i} toko={lists.customers.find((c: any) => c.id === i.order.customer_id)?.name ?? "?"} onSelesai={() => setUlang((n) => n + 1)} onPesan={onPesan} />)}</div>;
}
