"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { FilterPills, FilterSearch } from "@/components/FilterBar";
import { norm } from "@/lib/order/engine";
import { AreaFilter, diArea, Nominal, rp, teksEstimasi } from "./Nilai";
import { ambilPending } from "./data";
import { PilihBanyak } from "./PilihBanyak";
import { Alasan } from "./Alasan";
import { tgl } from "./DateInput";

const box = "rounded-2xl border border-white/10 bg-white/[0.04] p-4";
const n = (x: number) => x.toLocaleString("id-ID", { maximumFractionDigits: 3 });
const sisa = (a: any[]) => a.reduce((s, i) => s + i.pending, 0);
const unik = (a: any[], k: string) => new Set(a.map((i) => i[k])).size;
/** Kelompokkan lalu urutkan dari sisa terbanyak. */
const group = (a: any[], k: string) => {
  const g = new Map<string, any[]>();
  for (const i of a) g.set(i[k], [...(g.get(i[k]) ?? []), i]);
  return [...g.values()].sort((x, y) => sisa(y) - sisa(x));
};

function Lipat({ judul, info, children }: { judul: React.ReactNode; info: React.ReactNode; children: React.ReactNode }) {
  const [buka, setBuka] = useState(false);
  return (
    <div className={box}>
      <button className="flex w-full justify-between gap-3 text-left" aria-expanded={buka} onClick={() => setBuka(!buka)}>
        <span><span className="block font-medium">{judul}</span><span className="block text-xs text-slate-400">{info}</span></span><span>{buka ? "▴" : "▾"}</span>
      </button>
      {buka && <div className="mt-3 space-y-2">{children}</div>}
    </div>
  );
}

const Logo = ({ brand, teks }: { brand: string; teks: string }) => <span className="flex items-center gap-2"><BrandLogo brand={brand} size={24} />{teks}</span>;

/** Tingkat brand sebelum rincian barang. */
const PerBrand = ({ a, children }: { a: any[]; children: (isi: any[]) => React.ReactNode }) => group(a, "brandNama").map((b) => (
  <Lipat key={b[0].brandNama} judul={<Logo brand={b[0].brand} teks={b[0].brandNama} />} info={`${unik(b, "productId")} barang · sisa ${n(sisa(b))} · ${rp(b.reduce((s, i) => s + (i.estimasi ? 0 : i.price ?? 0) * i.pending, 0))}${teksEstimasi(b)}`}>
    {children(b)}
  </Lipat>
));

const Rincian = ({ judul, i, onAlasan }: { judul: React.ReactNode; i: any; onAlasan: (id: string, teks: string) => void }) => (
  <div className="border-t border-white/10 pt-2 text-sm">
    <div>{judul}</div>
    <p className="text-xs text-slate-400">Order {n(i.qty)} · Terkirim {n(i.fulfilled)} · <b className="text-amber-600">Sisa {n(i.pending)}</b></p>
    <Alasan ids={[i.id]} awal={i.catatan} onSimpan={(t) => onAlasan(i.id, t)} />
  </div>
);

export function Pending({ lists, versi }: { lists: any; versi: string }) {
  const [data, setData] = useState<any>(null);
  const [galat, setGalat] = useState("");
  const [mode, setMode] = useState("toko");
  const [cari, setCari] = useState("");
  const [area, setArea] = useState("");
  useEffect(() => {
    let aktif = true;
    ambilPending().then((j) => {
      if (aktif) setData(j);
    }).catch((e) => { if (aktif) setGalat(e.message); });
    return () => { aktif = false; };
  }, [versi]);
  if (galat) return <p className="text-sm text-rose-500">{galat}</p>;
  if (!data) return <p className="text-sm text-slate-400">Menghitung order yang belum terpenuhi…</p>;

  const nama = (list: any[]) => new Map<string, string>(list.map((x) => [x.id, x.name]));
  const toko = nama(lists.customers), barang = nama(lists.products), order = new Map<string, any>(data.orders.map((o: any) => [o.id, o]));
  const catat = (id: string, teks: string) => setData((d: any) => ({ ...d, items: d.items.map((x: any) => (x.id === id ? { ...x, catatan: teks } : x)) }));
  const items = data.items.map((i: any) => {
    const o = order.get(data.itemOrder[i.id]);
    return { ...i, brand: lists.products.find((p: any) => p.id === i.productId)?.brand ?? "", oid: o.id, brandNama: lists.products.find((p: any) => p.id === i.productId)?.brand || "Tanpa brand", o, toko: toko.get(i.customerId) ?? "?", barang: barang.get(i.productId) ?? `MIX: ${i.label}` };
  });
  const toko_ = new Map<string, any>(lists.customers.map((c: any) => [c.id, c]));
  const tampil = items.filter((i: any) => i.pending > 0 && diArea(toko_.get(i.customerId), area) && norm(cari).split(" ").every((k) => norm(`${i.toko} ${i.barang}`).includes(k)));
  const ringkas = [["Order", unik(tampil, "oid")], ["Toko", unik(tampil, "toko")], ["Barang", unik(tampil, "barang")], ["Qty sisa", sisa(tampil)]] as const;
  const nilai = (a: any[]) => rp(a.reduce((s, i) => s + (i.estimasi ? 0 : i.price ?? 0) * i.pending, 0)) + teksEstimasi(a);

  return (
    <div className="space-y-3">
      <div className={box}>
        <p className="lbl">Nominal belum terpenuhi</p><p className="text-2xl font-semibold tabular-nums">{nilai(tampil)}</p>
        <div className="mt-3 grid grid-cols-4 gap-2 text-center">{ringkas.map(([k, v]) => <div key={k} className="rounded-xl bg-slate-500/10 py-1.5"><p className="text-base font-semibold tabular-nums">{n(v)}</p><p className="text-[11px] text-slate-400">{k}</p></div>)}</div>
      </div>
      <FilterSearch className="w-full" value={cari} onChange={setCari} placeholder="🔍 Cari toko atau barang…" />
      <div className="flex flex-wrap items-center gap-2">
        <FilterPills id="pending-mode" size="sm" className="w-fit" value={mode} onChange={setMode} items={[{ key: "toko", label: "Per Toko" }, { key: "barang", label: "Per Barang" }, { key: "alasan", label: "Per Alasan" }]} />
        <AreaFilter id="area-pending" customers={lists.customers} value={area} onChange={setArea} />
      </div>
      {tampil.length > 0 && <PilihBanyak items={tampil} onSimpan={(ids, t) => ids.forEach((id) => catat(id, t))} />}
      <div className="order-grid">
      {!tampil.length && <p className="text-center text-sm text-slate-400">Tidak ada order yang belum terpenuhi.</p>}
      {mode === "alasan"
        ? group(tampil.map((i: any) => ({ ...i, sebab: (i.catatan || "Belum ada alasan").trim().toLowerCase() })), "sebab").map((a) => (
          <Lipat key={a[0].sebab} judul={a[0].catatan || "Belum ada alasan"} info={`${unik(a, "productId")} barang · ${unik(a, "toko")} toko · qty ${n(sisa(a))} · ${nilai(a)}`}>
            {group(a, "productId").map((b) => (
              <Lipat key={b[0].productId ?? b[0].id} judul={<Logo brand={b[0].brand} teks={b[0].barang} />} info={`qty ${n(sisa(b))} · ${unik(b, "toko")} toko · ${nilai(b)}`}>
                {b.map((i) => <Rincian key={i.id} onAlasan={catat} judul={`${i.toko} · ${tgl(i.o.order_date)}`} i={i} />)}
              </Lipat>
            ))}
          </Lipat>
        ))
        : mode === "toko"
        ? group(tampil, "toko").map((t) => (
          <Lipat key={t[0].customerId} judul={t[0].toko} info={`${unik(t, "oid")} order · ${unik(t, "barang")} barang · sisa ${n(sisa(t))} · ${nilai(t)}`}>
            {group(t, "oid").map((o) => (
              <Lipat key={o[0].oid} judul={`Order ${tgl(o[0].o.order_date)}`} info={<>{o[0].o.order_number} · {o.length} barang · sisa {n(sisa(o))}<Nominal items={items.filter((i: any) => i.oid === o[0].oid)} /></>}>
                <PerBrand a={o}>{(isi) => [...isi].sort((a, b) => a.barang.localeCompare(b.barang)).map((i) => <Rincian key={i.id} onAlasan={catat} judul={i.barang} i={i} />)}</PerBrand>
              </Lipat>
            ))}
          </Lipat>
        ))
        : <PerBrand a={tampil}>{(isi) => group(isi, "productId").map((b) => (
          <Lipat key={b[0].productId} judul={b[0].barang} info={`${unik(b, "toko")} toko · sisa ${n(sisa(b))} · ${nilai(b)}`}>
            {group(b, "customerId").map((t) => (
              <Lipat key={t[0].customerId} judul={t[0].toko} info={`sisa ${n(sisa(t))} dari ${unik(t, "oid")} order · ${nilai(t)}`}>
                {t.map((i) => <Rincian key={i.id} onAlasan={catat} judul={`Order ${tgl(i.o.order_date)} · ${i.o.order_number}`} i={i} />)}
              </Lipat>
            ))}
          </Lipat>
        ))}</PerBrand>}
      </div>
    </div>
  );
}
