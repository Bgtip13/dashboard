"use client";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { rp, rpShort } from "@/lib/utils";
import { formatTanggal } from "@/lib/produk";
import { KATEGORI_SARAN, type BrandSaran, type HasilSaran, type ItemSaran, type StatusItem } from "@/lib/saranProduk";
import BrandLogo from "./BrandLogo";
import Icn from "./Icn";

const LIMIT_AWAL = 40; // baris awal per brand; sisanya lewat tombol "Tampilkan semua"

type FilterStatus = "all" | StatusItem;
const STATUS_STYLE: Record<StatusItem, { cls: string; label: string }> = {
  saran: { cls: "bg-amber-500/15 text-amber-300", label: "Saran" },
  sudah: { cls: "bg-emerald-500/15 text-emerald-300", label: "Sudah diambil" },
  belum: { cls: "bg-white/10 text-slate-400", label: "Belum pernah" },
};

const singkat = (label: string) => label.split(" ")[0].slice(0, 3);

function Dots({ item, bulan }: { item: ItemSaran; bulan: string[] }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-flex gap-1">
        {item.dots.map((d, i) => (
          <span key={i} title={`${bulan[i]}: ${d ? "diambil" : "tidak diambil"}`}
            className={`h-2.5 w-2.5 rounded-full ${d ? "bg-emerald-400" : "bg-white/15"}`} />
        ))}
      </span>
      <span className="text-sm tabular-nums text-slate-400">{item.bulanAmbil}/{item.dots.length}</span>
    </span>
  );
}

/** Baris label (kiri) – nilai (kanan) untuk kartu item di mobile; sejajar walau label panjang */
function Fakta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="shrink-0 whitespace-nowrap text-right text-[0.95rem] tabular-nums text-slate-200">{children}</dd>
    </div>
  );
}

function Mini({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-3 sm:px-4">
      <p className="lbl">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums sm:mt-0.5">{children}</p>
    </div>
  );
}

function BrandItems({ b, bulan, hasPeriode }: { b: BrandSaran; bulan: string[]; hasPeriode: boolean }) {
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [semua, setSemua] = useState(false);
  const list = useMemo(() => (filter === "all" ? b.items : b.items.filter((i) => i.status === filter)), [b.items, filter]);
  const tampil = semua ? list : list.slice(0, LIMIT_AWAL);
  const chips: { k: FilterStatus; label: string; n: number }[] = [
    { k: "all", label: "Semua item", n: b.items.length },
    { k: "saran", label: "Saran", n: b.nSaran },
    { k: "sudah", label: "Sudah diambil", n: b.nSudah },
    { k: "belum", label: "Belum pernah", n: b.nBelum },
  ];

  return (
    <div className="border-t border-white/10 bg-black/10 px-3 pb-4 pt-3 sm:px-5">
      {/* Mobile: chip bisa digeser ke samping (tanpa membungkus jadi banyak baris) */}
      <div className="-mx-3 mb-3 flex items-center gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {chips.filter((c) => c.k === "all" || c.n > 0).map((c) => (
          <button key={c.k} type="button" aria-pressed={filter === c.k}
            onClick={() => { setFilter(c.k); setSemua(false); }}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition-colors sm:px-3 sm:py-1 ${filter === c.k ? "border-indigo-400/50 bg-indigo-500/25 font-semibold text-indigo-200" : "border-white/10 text-slate-300 hover:bg-white/10"}`}>
            {c.label} <span className="tabular-nums opacity-70">{c.n}</span>
          </button>
        ))}
      </div>
      {/* Mobile: kartu per item */}
      <ul className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 sm:hidden">
        {tampil.map((it) => {
          const st = STATUS_STYLE[it.status];
          return (
            <li key={it.barang} className="space-y-3 px-4 py-4">
              <div>
                <p className="break-words text-base font-medium leading-snug">{it.barang}</p>
                {it.kategori && <p className="mt-0.5 text-xs text-slate-500">{it.kategori}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${st.cls}`}>{st.label}</span>
                {it.status === "sudah" && <span className="text-sm tabular-nums text-slate-400">qty {it.qtyIni.toLocaleString("id-ID")}</span>}
              </div>
              <dl className="divide-y divide-white/10 rounded-xl border border-white/10 bg-white/[0.03] px-3.5">
                {it.bulanAmbil > 0 && (
                  <>
                    {hasPeriode && <Fakta label="Riwayat"><Dots item={it} bulan={bulan} /></Fakta>}
                    <Fakta label="Terakhir diambil">{it.terakhir ? formatTanggal(it.terakhir) : "–"}</Fakta>
                    <Fakta label="Rata² qty/bln">{Math.round(it.avgQty).toLocaleString("id-ID")}</Fakta>
                    <Fakta label="Rata² penjualan/bln"><span className="font-semibold">{rp(it.avgRp)}</span></Fakta>
                  </>
                )}
                <Fakta label="Diambil toko lain">{it.tokoLain.toLocaleString("id-ID")} toko</Fakta>
              </dl>
            </li>
          );
        })}
        {tampil.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">Tidak ada item.</li>}
      </ul>

      {/* Tablet / desktop: tabel */}
      <div className="hidden overflow-x-auto rounded-xl border border-white/10 sm:block">
        <table className="w-full whitespace-nowrap text-base">
          <thead>
            <tr className="border-b border-white/10 bg-white/5 text-left lbl">
              <th className="px-4 py-3 font-semibold">Nama Barang</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Riwayat</th>
              <th className="px-4 py-3 text-right font-semibold">Rata² Qty/bln</th>
              <th className="px-4 py-3 text-right font-semibold">Rata² Penjualan/bln</th>
              <th className="px-4 py-3 font-semibold">Terakhir diambil</th>
              <th className="px-4 py-3 text-right font-semibold">Toko lain</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map((it) => {
              const st = STATUS_STYLE[it.status];
              return (
                <tr key={it.barang} className="border-b border-white/5 transition-colors hover:bg-white/[0.06]">
                  <td className="max-w-[clamp(14rem,32vw,40rem)] px-4 py-3 font-medium">
                    <span className="block truncate" title={it.barang}>{it.barang}</span>
                    {it.kategori && <span className="block truncate text-xs text-slate-500">{it.kategori}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-sm font-medium ${st.cls}`}>{st.label}</span>
                    {it.status === "sudah" && <span className="ml-2 text-sm tabular-nums text-slate-400">qty {it.qtyIni.toLocaleString("id-ID")}</span>}
                  </td>
                  <td className="px-4 py-3">{hasPeriode ? <Dots item={it} bulan={bulan} /> : <span className="text-slate-500">–</span>}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{it.bulanAmbil ? Math.round(it.avgQty).toLocaleString("id-ID") : <span className="text-slate-500">–</span>}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{it.bulanAmbil ? rp(it.avgRp) : <span className="font-normal text-slate-500">–</span>}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-300">{it.terakhir ? formatTanggal(it.terakhir) : <span className="text-slate-500">–</span>}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-400" title="Jumlah toko lain yang mengambil barang ini">{it.tokoLain.toLocaleString("id-ID")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {list.length > LIMIT_AWAL && (
        <button type="button" onClick={() => setSemua((s) => !s)}
          className="mt-3 w-full rounded-full border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/10 sm:w-auto sm:py-2">
          {semua ? "Ringkas ▴" : `Tampilkan semua ${list.length.toLocaleString("id-ID")} item ▾`}
        </button>
      )}
    </div>
  );
}

export default function SaranProduk({ hasil, toko, bulanSekarang }: {
  hasil: HasilSaran; toko: string; bulanSekarang: string;
}) {
  const [buka, setBuka] = useState<ReadonlySet<string>>(() => new Set());
  const [rutin, setRutin] = useState(false); // true = hanya yang diambil ≥ 2 bulan
  const [panel, setPanel] = useState(true);

  const minBulan = rutin ? 2 : 1;
  const ringkas = hasil.bulanRiwayat.map(singkat).join(", ");

  // Terapkan filter "Rutin" pada hitungan saran (daftar item di dalam brand tetap lengkap)
  const brands = useMemo(() => hasil.brands
    .map((b) => {
      const s = b.items.filter((i) => i.status === "saran" && i.bulanAmbil >= minBulan);
      return { ...b, nSaranT: s.length, potensiT: s.reduce((x, i) => x + i.avgRp, 0) };
    })
    .filter((b) => b.nSaranT > 0)
    .sort((x, y) => y.potensiT - x.potensiT || y.nSaranT - x.nSaranT), [hasil.brands, minBulan]);

  const totSaran = brands.reduce((s, b) => s + b.nSaranT, 0);
  const totPotensi = brands.reduce((s, b) => s + b.potensiT, 0);
  const totSudah = hasil.brands.reduce((s, b) => s + b.nSudah, 0);

  const toggle = (brand: string) => setBuka((cur) => {
    const n = new Set(cur);
    if (n.has(brand)) n.delete(brand); else n.add(brand);
    return n;
  });

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      className="saran-produk rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-4 sm:p-5">
      <button type="button" onClick={() => setPanel((p) => !p)} aria-expanded={panel}
        className="flex w-full flex-wrap items-start justify-between gap-3 text-left">
        <span>
          <span className="flex items-center gap-2 lbl">
            <Icn e="🎯" className="h-4 w-4" />
            <span>Saran Produk<span className="hidden sm:inline"> · <span className="text-indigo-300">{toko}</span></span></span>
          </span>
          <span className="mt-1.5 block break-words text-lg font-semibold leading-snug text-indigo-300 sm:hidden">{toko}</span>
          <span className="mt-1.5 block text-sm leading-relaxed text-slate-400">
            {hasil.bulanRiwayat.length > 0
              ? <>Item yang diambil toko ini pada <b className="text-slate-300">{ringkas}</b> tetapi belum diambil bulan <b className="text-slate-300">{bulanSekarang}</b>.</>
              : <>Belum ada bulan sebelumnya yang bisa dijadikan riwayat.</>}
          </span>
        </span>
        <span className="shrink-0 rounded-full border border-white/10 px-2.5 py-0.5 text-[0.75rem] font-medium text-slate-300">{panel ? "Sembunyikan ▴" : "Tampilkan ▾"}</span>
      </button>

      {panel && (
        <div className="mt-5 space-y-5 sm:mt-4 sm:space-y-4">
          {!hasil.adaRiwayat ? (
            <p className="rounded-2xl border border-white/10 bg-white/[0.03] py-10 text-center text-slate-500">
              🔍 Toko ini belum punya transaksi kategori yang disarankan pada {ringkas || "bulan-bulan sebelumnya"}, jadi belum ada dasar untuk saran produk.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
                <Mini label="Item disarankan">{totSaran.toLocaleString("id-ID")}</Mini>
                <Mini label="Brand">{brands.length.toLocaleString("id-ID")}</Mini>
                <Mini label="Estimasi potensi / bln"><span className="text-emerald-300">{rpShort(totPotensi)}</span></Mini>
                <Mini label="Sudah diambil bulan ini">{totSudah.toLocaleString("id-ID")}</Mini>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="flex w-full rounded-full border border-white/10 p-0.5 text-sm sm:inline-flex sm:w-auto">
                  {([[false, "Semua riwayat"], [true, "Rutin (≥ 2 bulan)"]] as const).map(([v, l]) => (
                    <button key={l} type="button" aria-pressed={rutin === v} onClick={() => setRutin(v)}
                      className={`flex-1 whitespace-nowrap rounded-full px-2.5 py-2 transition-colors sm:flex-none sm:px-3.5 sm:py-1.5 ${rutin === v ? "bg-indigo-500/25 font-semibold text-indigo-200" : "text-slate-300 hover:bg-white/10"}`}>{l}</button>
                  ))}
                </div>
                {brands.length > 0 && (
                  <button type="button" onClick={() => setBuka(buka.size ? new Set() : new Set(brands.map((b) => b.brand)))}
                    className="self-end rounded-full px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-white/10 sm:ml-auto sm:self-auto">
                    {buka.size ? "Tutup semua brand" : "Buka semua brand"}
                  </button>
                )}
              </div>

              {brands.length === 0 ? (
                <p className="rounded-2xl border border-white/10 bg-white/[0.03] py-10 text-center text-slate-400">
                  ✅ {rutin ? "Tidak ada item rutin yang tertinggal." : "Semua item yang pernah diambil toko ini sudah diambil lagi bulan ini."}
                </p>
              ) : (
                <ul className="space-y-2">
                  {brands.map((b) => {
                    const on = buka.has(b.brand);
                    const cakupan = b.items.length ? Math.round((b.nSudah / b.items.length) * 100) : 0;
                    return (
                      <li key={b.brand || "_"} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                        <button type="button" onClick={() => toggle(b.brand)} aria-expanded={on}
                          className="flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-white/[0.05] sm:items-center sm:gap-4 sm:px-5 sm:py-3">
                          <BrandLogo brand={b.brand} size={40} className="mt-0.5 sm:mt-0" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start justify-between gap-3">
                              <span className="block break-words text-base font-semibold leading-snug sm:truncate">{b.brandLabel}</span>
                              <span className="flex shrink-0 items-center gap-2 sm:hidden">
                                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-amber-300">{b.nSaranT} saran</span>
                                <span aria-hidden className="text-xs opacity-70">{on ? "▾" : "▸"}</span>
                              </span>
                            </span>
                            <span className="mt-0.5 block text-sm text-slate-400">
                              {b.items.length} item · {b.nSudah} sudah diambil bulan ini
                            </span>
                            <span className="mt-1 block text-sm text-slate-400 sm:hidden">
                              Estimasi <b className="tabular-nums text-emerald-300">{rpShort(b.potensiT)}</b> / bln
                            </span>
                            <span className="mt-2 block h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-white/10" title={`${cakupan}% item brand sudah diambil bulan ini`}>
                              <span className="block h-full rounded-full bg-emerald-400/70" style={{ width: `${cakupan}%` }} />
                            </span>
                          </span>
                          <span className="hidden text-right sm:block">
                            <span className="block text-sm text-slate-400">Estimasi / bln</span>
                            <span className="block font-semibold tabular-nums text-emerald-300">{rpShort(b.potensiT)}</span>
                          </span>
                          <span className="hidden rounded-full bg-amber-500/15 px-3 py-1 text-sm font-semibold tabular-nums text-amber-300 sm:inline">
                            {b.nSaranT} saran
                          </span>
                          <span aria-hidden className="hidden text-xs opacity-70 sm:inline">{on ? "▾" : "▸"}</span>
                        </button>
                        {on && <BrandItems b={b} bulan={hasil.bulanRiwayat} hasPeriode={hasil.bulanRiwayat.length > 0} />}
                      </li>
                    );
                  })}
                </ul>
              )}

              <p className="text-xs leading-relaxed text-slate-500">
                Hanya kategori {KATEGORI_SARAN.join(", ")}. Saran dihitung dari pengambilan toko pada {ringkas}; estimasi = rata-rata penjualan per bulan saat item diambil.
                Titik hijau = bulan item diambil. &quot;Belum pernah&quot; = item brand yang diambil toko lain tetapi belum oleh toko ini.
                {hasil.brandLengkap > 0 && ` ${hasil.brandLengkap} brand sudah lengkap bulan ini.`}
                {hasil.bulanRiwayat.length < 3 && " Riwayat kurang dari 3 bulan karena tab bulan sebelumnya belum tersedia."}
              </p>
            </>
          )}
        </div>
      )}
    </motion.div>
  );
}
