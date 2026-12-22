"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { FilterPills, FilterSearch } from "@/components/FilterBar";
import { norm } from "@/lib/order/engine";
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

function Lipat({ judul, info, children }: { judul: React.ReactNode; info: string; children: React.ReactNode }) {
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

const Rincian = ({ judul, i }: { judul: React.ReactNode; i: any }) => (
  <div className="border-t border-white/10 pt-2 text-sm">
    <div>{judul}</div>
    <p className="text-xs text-slate-400">Order {n(i.qty)} · Terkirim {n(i.fulfilled)} · <b className="text-amber-600">Sisa {n(i.pending)}</b></p>
  </div>
);

export function Pending({ lists, versi }: { lists: any; versi: string }) {
  const [data, setData] = useState<any>(null);
  const [galat, setGalat] = useState("");
  const [mode, setMode] = useState("toko");
  const [cari, setCari] = useState("");
  useEffect(() => {
    let aktif = true;
    fetch("/api/order/orders?pending=1").then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (aktif) setData(j);
    }).catch((e) => { if (aktif) setGalat(e.message); });
    return () => { aktif = false; };
  }, [versi]);
  if (galat) return <p className="text-sm text-rose-500">{galat}</p>;
  if (!data) return <p className="text-sm text-slate-400">Menghitung order yang belum terpenuhi…</p>;

  const nama = (list: any[]) => new Map<string, string>(list.map((x) => [x.id, x.name]));
  const toko = nama(lists.customers), barang = nama(lists.products), order = new Map<string, any>(data.orders.map((o: any) => [o.id, o]));
  const items = data.items.map((i: any) => {
    const o = order.get(data.itemOrder[i.id]);
    return { ...i, brand: lists.products.find((p: any) => p.id === i.productId)?.brand ?? "", oid: o.id, o, toko: toko.get(i.customerId) ?? "?", barang: barang.get(i.productId) ?? "?" };
  });
  const tampil = items.filter((i: any) => norm(cari).split(" ").every((k) => norm(`${i.toko} ${i.barang}`).includes(k)));
  const ringkas = [["Order belum terpenuhi", unik(tampil, "oid")], ["Toko", unik(tampil, "toko")], ["Jenis barang", unik(tampil, "barang")], ["Total qty sisa", sisa(tampil)]] as const;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{ringkas.map(([k, v]) => <div key={k} className={box}><p className="lbl">{k}</p><p className="text-2xl font-semibold tabular-nums">{n(v)}</p></div>)}</div>
      <FilterPills id="pending-mode" className="w-fit" value={mode} onChange={setMode} items={[{ key: "toko", label: "Per Toko" }, { key: "barang", label: "Per Barang" }]} />
      <FilterSearch className="w-full" value={cari} onChange={setCari} placeholder="🔍 Cari toko atau barang…" />
      {!tampil.length && <p className="text-center text-sm text-slate-400">Tidak ada order yang belum terpenuhi.</p>}
      {mode === "toko"
        ? group(tampil, "toko").map((t) => (
          <Lipat key={t[0].customerId} judul={t[0].toko} info={`${unik(t, "oid")} order · ${unik(t, "barang")} barang · sisa ${n(sisa(t))}`}>
            {group(t, "oid").map((o) => (
              <Lipat key={o[0].oid} judul={`Order ${tgl(o[0].o.order_date)}`} info={`${o[0].o.order_number} · ${o.length} barang · sisa ${n(sisa(o))}`}>
                {o.map((i) => <Rincian key={i.id} judul={<Logo brand={i.brand} teks={i.barang} />} i={i} />)}
              </Lipat>
            ))}
          </Lipat>
        ))
        : group(tampil, "barang").map((b) => (
          <Lipat key={b[0].productId} judul={<Logo brand={b[0].brand} teks={b[0].barang} />} info={`${unik(b, "toko")} toko · sisa ${n(sisa(b))}`}>
            {group(b, "toko").map((t) => (
              <Lipat key={t[0].customerId} judul={t[0].toko} info={`sisa ${n(sisa(t))} dari ${unik(t, "oid")} order`}>
                {t.map((i) => <Rincian key={i.id} judul={`Order ${tgl(i.o.order_date)} · ${i.o.order_number}`} i={i} />)}
              </Lipat>
            ))}
          </Lipat>
        ))}
    </div>
  );
}
