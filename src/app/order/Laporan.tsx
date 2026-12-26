"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import DateRangePicker from "@/components/DateRangePicker";
import { sebelumnya, total } from "@/lib/order/laporan";
import { ambilPending } from "./data";
import { tgl } from "./DateInput";
import { AreaFilter, diArea, rp } from "./Nilai";
import { panel } from "./Ringkasan";

const hari = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
/** Urutan klik: alasan, kategori barang, merek, produk, toko. */
const TINGKAT = [["alasan", "Alasan"], ["kategori", "Kategori"], ["merek", "Merek"], ["produk", "Produk"], ["toko", "Toko"]] as const;
const angka = (x: number) => x.toLocaleString("id-ID", { maximumFractionDigits: 1 });

function Cabang({ items, level }: { items: any[]; level: number }) {
  const [buka, setBuka] = useState<string[]>([]);
  const [kunci, jenis] = TINGKAT[level];
  const g = new Map<string, any[]>();
  for (const i of items) {
    const k = String(i[kunci]).trim().toLowerCase();
    if (!g.has(k)) g.set(k, []);
    g.get(k)!.push(i);
  }
  return (
    <>
      {[...g].map(([k, a]) => ({ k, a, t: total(a) })).sort((x, y) => y.t.pending - x.t.pending).map(({ k, a, t }) => {
        const daun = level === TINGKAT.length - 1, aktif = buka.includes(k);
        const isi = (
          <>
            <span className="min-w-0 break-words">{!daun && <span aria-hidden className="mr-2">{aktif ? "▾" : "▸"}</span>}{(kunci === "merek" || kunci === "produk") && <span className="mr-2 inline-block align-middle"><BrandLogo brand={a[0].merek} size={28} /></span>}<span className="font-medium">{a[0][kunci]}</span><span className="ml-2 text-xs text-slate-400">{jenis}{daun ? ` · ${a[0].area} · ${[...new Set(a.map((i) => tgl(i.orderDate)))].join(", ")}` : ""}</span></span>
            <span className="shrink-0 text-right tabular-nums">{angka(t.pending)} qty<span className="block text-xs text-slate-400">{rp(t.hilang)}</span></span>
          </>
        );
        const gaya = "flex w-full items-center justify-between gap-3 border-b border-white/10 py-2.5 text-left text-sm";
        return daun ? <div key={k} className={gaya}>{isi}</div> : (
          <div key={k}>
            <button type="button" aria-expanded={aktif} className={gaya} onClick={() => setBuka((b) => (aktif ? b.filter((x) => x !== k) : [...b, k]))}>{isi}</button>
            {aktif && <div className="ml-2 border-l border-white/10 pl-3 sm:ml-4 sm:pl-4"><Cabang items={a} level={level + 1} /></div>}
          </div>
        );
      })}
    </>
  );
}

export function Laporan({ lists, versi }: { lists: any; versi: string }) {
  const [data, setData] = useState<any>(null);
  const [galat, setGalat] = useState("");
  const [[dari, sampai], setRentang] = useState(() => [`${hari().slice(0, 8)}01`, hari()]);
  const [area, setArea] = useState("");
  useEffect(() => {
    let aktif = true;
    ambilPending().then((j) => { if (aktif) { setData(j); setGalat(""); } }).catch((e) => { if (aktif) setGalat(e.message); });
    return () => { aktif = false; };
  }, [versi]);
  if (galat) return <p className="text-sm text-rose-500">{galat}</p>;
  if (!data) return <div className={`${panel} h-32 animate-pulse`} />;

  const produk = new Map<string, any>(lists.products.map((p: any) => [p.id, p]));
  const toko = new Map<string, any>(lists.customers.map((c: any) => [c.id, c]));
  const items: any[] = data.items.filter((i: any) => diArea(toko.get(i.customerId), area)).map((i: any) => ({ ...i, alasan: i.catatan?.trim() || "Belum ada alasan", kategori: produk.get(i.productId)?.category || "Tanpa kategori", merek: produk.get(i.productId)?.brand || "Tanpa merek", produk: produk.get(i.productId)?.name ?? i.label, toko: toko.get(i.customerId)?.name ?? "?", area: toko.get(i.customerId)?.area || "-" }));
  const dalam = (a: string, b: string) => items.filter((i) => (!a || i.orderDate >= a) && (!b || i.orderDate <= b));
  const kini = dalam(dari, sampai), a = total(kini);
  const lalu = dari && sampai ? total(dalam(...sebelumnya(dari, sampai))) : null;
  const kartu = [["Order WhatsApp (qty)", "order"], ["Realisasi (qty)", "realisasi"], ["Pending (qty)", "pending"], ["Pemenuhan %", "persen"]] as const;
  const tanggal = new Set<string>(data.items.map((i: any) => i.orderDate));
  const pending = kini.filter((i) => i.pending > 0);

  return (
    <div className="space-y-3">
      <AreaFilter id="area-laporan" value={area} onChange={setArea} />
      <div className="max-w-md"><DateRangePicker dari={dari} sampai={sampai} onChange={(x, y) => setRentang([x, y])} max={hari()} adaData={tanggal} /></div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{kartu.map(([l, k]) => <div key={k} className={panel}><p className="lbl">{l}</p><p className="text-2xl font-semibold tabular-nums">{angka(a[k])}</p>{lalu && <p className="text-xs text-slate-400">periode lalu {angka(lalu[k])}</p>}</div>)}</div>
      <div className={panel}>
        <p className="font-semibold">Alasan belum terpenuhi</p>
        <p className="mb-2 text-sm text-slate-400">Potensi {rp(a.hilang)}, termasuk harga estimasi.</p>
        {!pending.length && <p className="text-sm text-slate-400">Tidak ada pending pada area dan tanggal ini.</p>}
        <Cabang key={`${area}|${dari}|${sampai}`} items={pending} level={0} />
      </div>
    </div>
  );
}
