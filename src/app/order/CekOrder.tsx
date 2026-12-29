"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useEffect, useState } from "react";
import { FilterSearch } from "@/components/FilterBar";
import { norm } from "@/lib/order/engine";
import { buatXlsx } from "@/lib/xlsx";
import { PILIHAN } from "./Alasan";
import { DateInput, tgl } from "./DateInput";
import { buangCache } from "./data";
import { Ikon } from "./Ikon";
import { barisBaru, kurangBaris, LineEditor } from "./LineEditor";
import { diArea, rp } from "./Nilai";
import { Pick } from "./Pick";

const box = "rounded-2xl border border-white/10 bg-white/[0.04] p-3";
const field = "h-11 min-w-0 rounded-xl border border-white/10 bg-white/5 px-3 text-sm outline-none [&>option]:bg-slate-900";
const kolom = "grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem_3.5rem] gap-2";
const nilai = (a: any[], k: "fulfilled" | "pending") => a.reduce((s, i) => s + (i.status === "CANCELLED" || i.estimasi ? 0 : i.price ?? 0) * i[k], 0);
const kirim = async (url: string, body: unknown) => {
  const r = await fetch(`/api/order/${url}`, { method: "POST", body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.json()).error);
};
type Pesan = (text: string, gagal?: boolean) => void;

export function CekOrder({ lists, versi, awal, onPesan }: { lists: any; versi: string; awal: { cari: string; tanggal: string }; onPesan: Pesan }) {
  const [data, setData] = useState<any>(null);
  const [galat, setGalat] = useState("");
  const [ulang, setUlang] = useState(0);
  const [cari, setCari] = useState(awal.cari);
  const [tanggal, setTanggal] = useState(awal.tanggal);
  const [dipilih, setDipilih] = useState(false); // tanggal dipilih sendiri, bukan bawaan hari ini
  const [area, setArea] = useState("");
  const [brand, setBrand] = useState("");
  const [kategori, setKategori] = useState("");
  const [status, setStatus] = useState("");
  const [buka, setBuka] = useState<string[]>([]);
  const [batas, setBatas] = useState(30);

  const muat = async () => {
    const r = await fetch("/api/order/orders?semua=1");
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    setData(j); setGalat("");
  };
  useEffect(() => { muat().catch((e) => setGalat(e.message)); }, [versi, ulang]); // eslint-disable-line react-hooks/exhaustive-deps

  const produk = new Map<string, any>(lists.products.map((p: any) => [p.id, p]));
  const toko = new Map<string, any>(lists.customers.map((c: any) => [c.id, c]));
  const kata = norm(cari).split(" ").filter(Boolean);
  // pencarian nama petshop menjangkau semua tanggal, kecuali tanggalnya dipilih sendiri
  const hari = kata.length && !dipilih ? "" : tanggal;
  const item = new Map<string, any>((data?.items ?? []).map((i: any) => [i.id, i]));
  const tanpaAlasan = (r: any) => { const i = item.get(r.id); return i?.pending > 0 && i.status !== "CANCELLED" && !r.alasan; };
  const cocok = (r: any) => {
    const p = produk.get(r.product_id), i = item.get(r.id);
    return (!brand || p?.brand === brand) && (!kategori || p?.category === kategori) && (!status || (status === "tanpa" ? tanpaAlasan(r) : status === "sudah" ? i?.fulfilled > 0 : i?.pending > 0 && i.status !== "CANCELLED"));
  };
  const baris = new Map<string, any[]>();
  for (const r of data?.rawItems ?? []) baris.set(r.order_id, [...(baris.get(r.order_id) ?? []), r]);
  const pertama = new Map<string, string>();
  for (const o of [...(data?.orders ?? [])].sort((a: any, b: any) => a.created_at.localeCompare(b.created_at)))
    if (o.status !== "CANCELLED" && !pertama.has(`${o.customer_id}|${o.order_date}`)) pertama.set(`${o.customer_id}|${o.order_date}`, o.id);
  const tambahan = new Map<string, Map<string, any>>();
  for (const x of data?.luar ?? []) {
    const id = pertama.get(`${x.customerId}|${x.date}`);
    if (!id || !x.productId) continue;
    const m = tambahan.get(id) ?? new Map<string, any>();
    const t = m.get(x.productId) ?? { productId: x.productId, qty: 0, amount: 0 };
    t.qty += x.qty; t.amount += x.amount;
    tambahan.set(id, m.set(x.productId, t));
  }
  const extra = (id: string) => [...(tambahan.get(id)?.values() ?? [])];
  const cocokExtra = (x: any) => { const p = produk.get(x.productId); return (!brand || p?.brand === brand) && (!kategori || p?.category === kategori) && (!status || status === "sudah"); };
  const grup = new Map<string, any[]>();
  for (const o of data?.orders ?? []) {
    const t = toko.get(o.customer_id);
    if ((hari && o.order_date !== hari) || !diArea(t, area) || !kata.every((k) => norm(t?.name ?? "").includes(k)) || !((baris.get(o.id) ?? []).some(cocok) || extra(o.id).some(cocokExtra))) continue;
    grup.set(o.customer_id, [...(grup.get(o.customer_id) ?? []), o]);
  }
  const urut = [...grup].sort((a, b) => (toko.get(a[0])?.name ?? "").localeCompare(toko.get(b[0])?.name ?? ""));
  const pilihan = (k: string) => [...new Set<string>(lists.products.map((p: any) => p[k]).filter(Boolean))].map((x) => ({ id: x, name: x }));
  const klik = (id: string) => setBuka((b) => (b.includes(id) ? b.filter((x) => x !== id) : [...b, id]));

  // laporan mengikuti filter tanggal, petshop, area, brand, dan kategori yang sedang aktif
  const laporan = (data?.orders ?? []).filter((o: any) => {
    const t = toko.get(o.customer_id);
    return o.status !== "CANCELLED" && (!hari || o.order_date === hari) && diArea(t, area) && kata.every((k) => norm(t?.name ?? "").includes(k));
  }).flatMap((o: any) => (baris.get(o.id) ?? []).flatMap((r) => {
    const p = produk.get(r.product_id), i = item.get(r.id), t = toko.get(o.customer_id);
    if (!i || !(i.pending > 0) || (status === "tanpa" && !tanpaAlasan(r)) || (brand && p?.brand !== brand) || (kategori && p?.category !== kategori)) return [];
    return [[tgl(o.order_date), t?.name ?? "?", t?.area ?? "", p?.brand || "Tanpa brand", p?.category || "Tanpa kategori", p?.name ?? `MIX: ${r.raw_product_name}`, i.qty, i.fulfilled, i.pending, i.status === "CANCELLED" || i.price == null || i.estimasi ? "" : Math.round(i.price * i.pending), i.status === "CANCELLED" ? `Dibatalkan${r.alasan ? `: ${r.alasan}` : ""}` : r.alasan || "Belum diisi"]];
  }));
  const unduh = () => {
    const judul = ["Tanggal order", "Petshop", "Area", "Brand", "Kategori", "Nama barang", "Qty order", "Supply", "Belum", "Nominal belum", "Alasan"];
    const file = new Blob([buatXlsx([judul, ...laporan], [14, 30, 12, 18, 18, 42, 10, 10, 10, 16, 26], "Belum terealisasi")], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = `alasan-belum-terealisasi-${hari || "semua-tanggal"}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="space-y-3">
      <FilterSearch className="w-full" value={cari} onChange={setCari} placeholder="🔍 Cari nama petshop (semua tanggal)…" />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <DateInput key={tanggal ? "isi" : "kosong"} value={tanggal} onChange={(t) => { setTanggal(t); setDipilih(!!t); }} />
        {tanggal && <button className="underline" onClick={() => { setTanggal(""); setDipilih(false); }}>Semua tanggal</button>}
        {tanggal && !hari && <span className="text-xs text-sky-600">Sedang mencari di semua tanggal</span>}
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 [&>div]:!w-full">
        <select aria-label="Area" className={field} value={area} onChange={(e) => setArea(e.target.value)}><option value="">Semua area</option>{["SOLO", "DIY", "SEMARANG"].map((a) => <option key={a}>{a}</option>)}</select>
        <Pick options={pilihan("brand")} value={brand} placeholder="Semua brand" onPick={setBrand} />
        <Pick options={pilihan("category")} value={kategori} placeholder="Semua kategori" onPick={setKategori} />
        <select aria-label="Status" className={field} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Semua status</option><option value="sudah">Terealisasi</option><option value="belum">Belum</option><option value="tanpa">Belum, alasan kosong</option></select>
      </div>
      <button className="btn-ghost" disabled={!laporan.length} onClick={unduh}>⬇ Unduh Excel alasan ({laporan.length} barang)</button>
      {galat && <p className="text-sm text-rose-500">{galat}</p>}
      {!galat && !data && <p className="text-sm text-slate-400">Memuat…</p>}
      {data && !urut.length && <p className="text-center text-sm text-slate-400">Tidak ada order yang cocok. Coba Semua tanggal.</p>}
      {urut.slice(0, batas).map(([c, orders]) => (
        <div key={c} className={box}>
          <button className="flex w-full justify-between gap-2 text-left font-semibold" aria-expanded={buka.includes(c)} onClick={() => klik(c)}>
            <span>{buka.includes(c) ? "▾" : "▸"} {toko.get(c)?.name ?? "Toko belum terdaftar"}</span><span className="shrink-0 text-xs font-normal text-slate-400">{orders.length} order</span>
          </button>
          {buka.includes(c) && [...orders].sort((a, b) => b.order_date.localeCompare(a.order_date)).map((o) => (
            <div key={o.id} className="mt-2 border-t border-white/10 pt-2">
              <button className="flex w-full justify-between text-left text-sm" aria-expanded={buka.includes(o.id)} onClick={() => klik(o.id)}>
                <span>{buka.includes(o.id) ? "▾" : "▸"} Order {tgl(o.order_date)}{o.status === "CANCELLED" ? " (batal)" : ""}</span><span className="text-xs text-slate-400">{o.order_number}</span>
              </button>
              {buka.includes(o.id) && <Order order={o} rows={baris.get(o.id) ?? []} cocok={cocok} extra={extra(o.id)} cocokExtra={cocokExtra} item={item} lists={lists} onPesan={onPesan} onSelesai={async () => { buangCache(); await muat().catch(() => setUlang((n) => n + 1)); }} />}
            </div>
          ))}
        </div>
      ))}
      {urut.length > batas && <button className="btn-ghost" onClick={() => setBatas(batas + 30)}>Tampilkan lagi ({urut.length - batas} toko)</button>}
    </div>
  );
}

/** Semua perubahan ditampung dulu, lalu disimpan sekali lewat tombol Simpan. */
function Order({ order, rows, cocok, extra, cocokExtra, item, lists, onPesan, onSelesai }: { order: any; rows: any[]; extra: any[]; cocokExtra: (x: any) => boolean; cocok: (r: any) => boolean; item: Map<string, any>; lists: any; onPesan: Pesan; onSelesai: () => Promise<void> }) {
  const kosong = { tanggal: order.order_date as string, toko: order.customer_id as string, alasan: {} as Record<string, string>, lain: [] as string[], ubah: {} as Record<string, any[]>, hapus: [] as string[], baru: [] as any[] };
  const [d, setD] = useState(kosong);
  const [proses, setProses] = useState(false);
  const [versi, setVersi] = useState(0);
  const produk = (id: string) => lists.products.find((p: any) => p.id === id);
  const struktur = d.tanggal !== order.order_date || d.toko !== order.customer_id || d.hapus.length > 0 || d.baru.length > 0 || Object.keys(d.ubah).length > 0;
  const alasanBaru = Object.entries(d.alasan).filter(([id, a]) => a !== (rows.find((r) => r.id === id)?.alasan ?? "") && !d.hapus.includes(id));
  const berubah = struktur || alasanBaru.length > 0;
  const semua = rows.map((r) => item.get(r.id)).filter(Boolean);

  const jalankan = async (fn: () => Promise<void>, pesan: string) => {
    setProses(true);
    try { await fn(); await onSelesai(); setD(kosong); setVersi((v) => v + 1); onPesan(pesan); }
    catch (e) { onPesan((e as Error).message, true); }
    setProses(false);
  };
  const batalkan = (id: string, batal: boolean) => {
    if (berubah) return onPesan("Simpan atau Batal dulu perubahan di order ini.", true);
    if (window.confirm(batal ? "Batalkan barang ini?" : "Aktifkan lagi barang ini?")) void jalankan(() => kirim("batal", { itemId: id, batal }), batal ? "Barang dibatalkan." : "Barang diaktifkan lagi.");
  };
  const hapusOrder = () => { if (window.confirm(`Hapus permanen order ${order.order_number}?`)) void jalankan(() => kirim("edit", { action: "delete", orderId: order.id }), "Order dihapus."); };
  const simpan = () => {
    const sisa = rows.filter((r) => !d.hapus.includes(r.id));
    // baris yang diedit diganti isi editornya (bisa jadi lebih dari satu baris)
    const hasil = [...sisa.flatMap((r) => d.ubah[r.id] ?? [{ id: r.id, productId: r.product_id, mix: !r.product_id, qty: Number(r.ordered_qty), unit: r.original_unit }]), ...d.baru];
    if (!hasil.length) return hapusOrder();
    if (!d.tanggal || [...sisa.flatMap((r) => d.ubah[r.id] ?? []), ...d.baru].some(kurangBaris)) return onPesan("Lengkapi tanggal, nama barang, dan qty.", true);
    if (d.lain.some((id) => item.get(id)?.pending > 0 && !d.hapus.includes(id) && !d.alasan[id]?.trim())) return onPesan("Tulis dulu alasannya.", true);
    void jalankan(async () => {
      // alasan dulu: boleh disimpan tanpa hak admin. Satu kiriman per jenis alasan.
      for (const a of new Set(alasanBaru.map(([, a]) => a))) await kirim("alasan", { itemIds: alasanBaru.filter((x) => x[1] === a).map(([id]) => id), alasan: a });
      if (struktur) await kirim("edit", { action: "update", orderId: order.id, customerId: d.toko, orderDate: d.tanggal, notes: order.notes,
        items: hasil.map((l) => ({ id: l.id, productId: l.mix ? null : l.productId, qty: l.qty, unit: l.unit ?? produk(l.productId)?.base_unit ?? null, raw: l.mix ? l.label || l.raw || "Mix" : l.raw })) });
    }, "Semua perubahan disimpan.");
  };
  return (
    <div key={versi} className="mt-2 space-y-2 text-sm">
      <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-xl bg-white p-2 shadow dark:bg-slate-900">
        <DateInput value={d.tanggal} onChange={(tanggal) => setD((x) => ({ ...x, tanggal }))} />
        <button className="btn-ink ml-auto" disabled={!berubah || proses} onClick={simpan}>{proses ? "Menyimpan…" : "Simpan"}</button>
        {berubah && <button className="btn-ghost" disabled={proses} onClick={() => { setD(kosong); setVersi((v) => v + 1); }}>Batal</button>}
        <Ikon nama="hapus" label="Hapus order" bahaya onClick={hapusOrder} />
      </div>
      <Pick options={lists.customers} value={d.toko} placeholder="Nama petshop" onPick={(t) => setD((x) => ({ ...x, toko: t || order.customer_id }))} />
      <div className="grid grid-cols-3 gap-2 text-center">
        {[["Jml barang", String(rows.length + extra.length)], ["Nominal terealisasi", rp(nilai(semua, "fulfilled") + extra.reduce((n, x) => n + x.amount, 0))], ["Nominal belum", rp(nilai(semua, "pending"))]].map(([l, v]) => <div key={l} className="rounded-xl bg-slate-500/10 p-2"><p className="text-[11px] text-slate-400">{l}</p><p className="font-semibold tabular-nums">{v}</p></div>)}
      </div>
      {order.raw_message && <details><summary className="cursor-pointer text-xs underline">Pesan WhatsApp asli</summary><p className="whitespace-pre-wrap break-words text-xs">{order.raw_message}</p></details>}
      <div className={`${kolom} border-b border-white/10 pb-1 text-xs text-slate-400`}><span>Nama barang</span><span className="text-right">Order</span><span className="text-right">Supply</span><span className="text-right">Belum</span></div>
      {rows.filter(cocok).map((r) => {
        const i = item.get(r.id), u = d.ubah[r.id], buang = d.hapus.includes(r.id);
        const nama = produk(r.product_id)?.name ?? `MIX: ${r.raw_product_name}`;
        const asli = r.raw_product_name !== "(manual)" ? r.raw_product_name : "";
        const alasan = d.alasan[r.id] ?? r.alasan ?? "";
        const tulis = d.lain.includes(r.id), batal = i?.status === "CANCELLED";
        const kurang = !batal && i?.pending > 0, penuh = !batal && !kurang && i?.fulfilled > 0;
        return (
          <div key={r.id} className="space-y-1 border-b border-white/10 pb-2">
            <div className={`${kolom} ${buang ? "line-through opacity-50" : ""}`}>
              <div className="min-w-0 break-words"><p className="font-medium">{nama}</p>{batal && <span className="inline-block rounded-full bg-rose-500/20 px-2 text-xs">Dibatalkan</span>}{penuh && <span className="mt-1 inline-block rounded-full bg-emerald-500/20 px-2 text-xs">Terealisasi</span>}{asli && asli !== nama && <p className="text-xs text-slate-400">Sebelum dirapikan: {asli}</p>}</div>
              <span className="text-right tabular-nums">{i?.qty ?? Number(r.ordered_qty)}</span><span className="text-right tabular-nums text-emerald-600">{i?.fulfilled ?? 0}</span><span className="text-right tabular-nums text-amber-600">{batal ? 0 : i?.pending ?? 0}</span>
            </div>
            {u && <LineEditor idPrefix={`ubah-${r.id}`} products={lists.products} lines={u} setLines={(f) => setD((x) => ({ ...x, ubah: { ...x.ubah, [r.id]: f(x.ubah[r.id] ?? []) } }))} />}
            <div className="flex items-center gap-2">
              {kurang ? (
              <select aria-label={`Alasan ${nama}`} className={`${field} flex-1`} disabled={buang} value={tulis ? "__lain" : alasan} onChange={(e) => { const v = e.target.value; setD((x) => ({ ...x, alasan: { ...x.alasan, [r.id]: v === "__lain" ? "" : v }, lain: v === "__lain" ? [...x.lain, r.id] : x.lain.filter((l) => l !== r.id) })); }}>
                <option value="">Pilih alasan</option>
                {[...new Set([...PILIHAN, ...(r.alasan ? [r.alasan] : [])])].map((p) => <option key={p}>{p}</option>)}
                <option value="__lain">Lainnya (tulis sendiri)…</option>
              </select>
              ) : <span className="flex-1" />}
              <button className="btn-ghost shrink-0 text-xs" disabled={proses} onClick={() => batalkan(r.id, !batal)}>{batal ? "Aktifkan" : "Batalkan"}</button>
              <Ikon nama="edit" label={u ? "Batal edit" : "Edit barang"} onClick={() => setD((x) => { const ubah = { ...x.ubah }; if (ubah[r.id]) delete ubah[r.id]; else ubah[r.id] = [barisBaru({ key: r.id, id: r.id, raw: r.raw_product_name, label: r.raw_product_name, mix: !r.product_id, productId: r.product_id ?? "", qty: Number(r.ordered_qty), unit: r.original_unit })]; return { ...x, ubah }; })} />
              <Ikon nama={buang ? "batal" : "hapus"} label={buang ? "Urungkan hapus" : "Hapus barang"} bahaya={!buang} onClick={() => setD((x) => ({ ...x, hapus: buang ? x.hapus.filter((h) => h !== r.id) : [...x.hapus, r.id] }))} />
            </div>
            {kurang && tulis && !buang && <input autoFocus aria-label={`Alasan lain untuk ${nama}`} placeholder="Tulis alasan…" maxLength={200} className={`${field} w-full`} value={alasan} onChange={(e) => setD((x) => ({ ...x, alasan: { ...x.alasan, [r.id]: e.target.value } }))} />}
          </div>
        );
      })}
      {extra.filter(cocokExtra).map((x) => (
        <div key={x.productId} className={`${kolom} border-b border-white/10 pb-2`}>
          <div className="min-w-0 break-words"><p className="font-medium">{produk(x.productId)?.name ?? "Barang belum terdaftar"}</p>
            <span className="mt-1 inline-block rounded-full bg-emerald-500/20 px-2 text-xs">Terealisasi</span><p className="text-xs text-sky-600">tambahan</p></div>
          <span className="text-right tabular-nums">{x.qty}</span><span className="text-right tabular-nums text-emerald-600">{x.qty}</span><span className="text-right tabular-nums text-amber-600">0</span>
        </div>
      ))}
      {d.baru.length
        ? <LineEditor idPrefix={`baru-${order.id}`} products={lists.products} lines={d.baru} setLines={(f) => setD((x) => ({ ...x, baru: f(x.baru) }))} />
        : <button className="btn-ghost" onClick={() => setD((x) => ({ ...x, baru: [barisBaru()] }))}>+ Barang</button>}
    </div>
  );
}
