"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Dashboard, Demand, History, downloadCsv } from "./Reports";
import { Table } from "./Table";
import { UNIT_LIST } from "@/lib/order/engine";

const api = async (url: string, body?: unknown) => {
  const r = await fetch(`/api/order/${url}`, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
};
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const field = "rounded-lg border border-slate-400/40 bg-transparent px-2 py-1.5 text-sm";
const TABS = ["Input WhatsApp", "Order & Pending", "Lost Sales", "Review Satuan", "Dashboard", "Produk", "Riwayat Toko", "Master Data"];

const Units = ({ value, onPick }: { value: string; onPick: (u: string) => void }) => (
  <select className={field} value={value} onChange={(e) => onPick(e.target.value)}>
    <option value="">satuan?</option>{UNIT_LIST.map((u) => <option key={u}>{u}</option>)}
  </select>
);

export default function OrderPage() {
  const [tab, setTab] = useState(4);
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [alias, setAlias] = useState("");
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState("Memuat…");
  const [cari, setCari] = useState("");
  const [form, setForm] = useState({ customerId: "", orderDate: "", rawMessage: "", notes: "" });
  const [lines, setLines] = useState<any[]>([]);

  const load = useCallback(async () => {
    const [lists, orders, queue] = await Promise.all([api("master", { action: "lists" }), api("orders"), api("master")]);
    setData({ ...lists, ...orders, queue }); setMsg("");
  }, []);
  useEffect(() => { Promise.resolve().then(load).catch((e) => setMsg(e.message)); }, [load]);

  const run = async (fn: () => Promise<unknown>, done = "Tersimpan.") => {
    setMsg("Memproses…");
    try { await fn(); await load(); setMsg(done); } catch (e) { setMsg((e as Error).message); }
  };
  const nama = (list: "products" | "customers", id: string) => data?.[list].find((x: any) => x.id === id)?.name ?? "?";
  const order = (id: string) => data.orders.find((o: any) => o.id === id);
  const items: any[] = (data?.items ?? []).map((i: any) => {
    const o = order(data.itemOrder[i.id]);
    return { ...i, o, area: data.customers.find((c: any) => c.id === i.customerId)?.area || "?", toko: nama("customers", i.customerId), produk: nama("products", i.productId), lost: i.status !== "CANCELLED" && i.price != null && !i.status.endsWith("REVIEW") ? i.pending * i.price : null };
  }).filter((i: any) => (!dari || i.orderDate >= dari) && (!sampai || i.orderDate <= sampai) && `${i.toko} ${i.produk} ${i.o.order_number} ${i.status} ${i.area}`.toLowerCase().includes(cari.toLowerCase()));

  const rank = (key: "toko" | "produk" | "area") => {
    const sum: Record<string, number> = {};
    for (const i of items) if (i.lost) { const k = key === "area" ? data.customers.find((c: any) => c.id === i.customerId)?.area || "?" : i[key]; sum[k] = (sum[k] ?? 0) + i.lost; }
    return Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => [k, rp(v)]);
  };
  // beberapa pesan: tiap pesan diawali "Order ...", diproses satu per satu
  const blocks = form.rawMessage.split(/\n(?=\s*order\b)/i);
  const edit = (n: number, patch: object) => setLines((l) => l.map((x, i) => (i === n ? { ...x, ...patch } : x)));

  return (
    <div className="space-y-5">
      <PageHeader crumb="Order Management" title="Order" sub={msg}>
        <button className="btn-ink rounded-full px-4 py-2 text-sm" onClick={() => run(() => api("sync", {}), "Sinkronisasi selesai.")}>Sync Data Penjualan</button>
      </PageHeader>
      <div className="flex flex-wrap gap-2">{TABS.map((t, i) => <button key={t} onClick={() => setTab(i)} className={`${tab === i ? "btn-ink" : "btn-ghost"} rounded-full px-4 py-2 text-sm`}>{t}</button>)}</div>
      {data && tab === 0 && (
        <section className="card space-y-3 p-4">
          <div className="flex flex-wrap gap-2">
            <select className={field} value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
              <option value="">Pilih toko</option>{[...data.customers].sort((a, b) => a.name.localeCompare(b.name)).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input className={field} placeholder="Nama toko di WhatsApp" value={alias} onChange={(e) => { setAlias(e.target.value); const hit = data.customerAliases[e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()]; if (hit) setForm({ ...form, customerId: hit }); }} />
            <input type="date" className={field} value={form.orderDate} onChange={(e) => setForm({ ...form, orderDate: e.target.value })} />
            <input className={field} placeholder="Catatan" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <textarea className={`${field} w-full`} rows={6} placeholder="Tempel pesan WhatsApp" value={form.rawMessage} onChange={(e) => { setForm({ ...form, rawMessage: e.target.value }); setLines([]); }} />
          <button className="btn-ghost rounded-full px-4 py-2 text-sm" onClick={() => run(async () => setLines((await api("master", { action: "parse", message: blocks[0] })).map((l: any) => ({ ...l, productId: l.match.id ?? "", save: false }))), "Periksa hasil di bawah.")}>Analisis Pesan</button>
          {blocks.length > 1 && <span className="ml-2 text-sm">{blocks.length} pesan; dianalisis satu per satu, pilih toko untuk tiap pesan.</span>}
          <button className="btn-ghost ml-2 rounded-full px-4 py-2 text-sm" onClick={() => setLines([...lines, { name: "(manual)", qty: null, unit: null, productId: "", save: false, match: { suggestions: [], status: "MANUAL" } }])}>Tambah baris</button>
          {lines.length > 0 && <>
            <Table head={["Dari WhatsApp", "Produk resmi", "Qty", "Satuan", "Status", "Simpan alias", ""]} rows={lines.map((l, n) => [
              l.name,
              <select key="p" className={`${field} max-w-60`} value={l.productId} onChange={(e) => edit(n, { productId: e.target.value })}>
                <option value="">Pilih produk</option>
                {l.match.suggestions.map((s: any) => <option key={"s" + s.id} value={s.id}>Saran: {s.name}</option>)}
                {data.products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>,
              <input key="q" type="number" className={`${field} w-20`} value={l.qty ?? ""} onChange={(e) => edit(n, { qty: Number(e.target.value) })} />,
              <Units key="u" value={l.unit ?? ""} onPick={(unit) => edit(n, { unit })} />,
              l.match.status,
              <input key="a" type="checkbox" checked={l.save} onChange={(e) => edit(n, { save: e.target.checked })} />,
              <button key="x" onClick={() => setLines(lines.filter((_, i) => i !== n))}>Hapus</button>,
            ])} />
            <button className="btn-ink rounded-full px-4 py-2 text-sm" onClick={() => run(async () => {
              await api("orders", { ...form, rawMessage: blocks[0], items: lines.map((l) => ({ productId: l.productId, rawName: l.name, qty: l.qty, unit: l.unit || null })) });
              setLines([]); setForm({ ...form, customerId: "", rawMessage: blocks.slice(1).join("\n"), notes: "" });
              if (alias.trim()) await api("master", { action: "customerAlias", alias, customerId: form.customerId }).catch(() => {});
              setAlias("");
              for (const l of lines.filter((x) => x.save && x.name !== "(manual)")) await api("master", { action: "alias", alias: l.name, productId: l.productId }).catch(() => {});
            })}>Simpan Order</button>
          </>}
        </section>
      )}
      {data && tab !== 0 && tab !== 3 && tab !== 7 && <div className="flex flex-wrap items-center gap-2">
        <input className={field} placeholder="Cari toko, produk, area, status" value={cari} onChange={(e) => setCari(e.target.value)} />
        <input type="date" aria-label="Dari" className={field} value={dari} onChange={(e) => setDari(e.target.value)} />
        <input type="date" aria-label="Sampai" className={field} value={sampai} onChange={(e) => setSampai(e.target.value)} />
        <button className="btn-ghost rounded-full px-4 py-2 text-sm" onClick={() => downloadCsv([["ID", "Tanggal", "Toko", "Area", "Produk", "Order", "Satuan", "Realisasi", "Sisa", "Harga", "Potensi", "Status"], ...items.map((i) => [i.o.order_number, i.orderDate, i.toko, i.area, i.produk, i.qty, i.unit, i.fulfilled, i.pending, i.price, i.lost, i.status])])}>Ekspor CSV</button>
      </div>}
      {data && tab === 4 && <Dashboard items={items} allocations={data.allocations} />}
      {data && tab === 5 && <Demand items={items} Table={Table} />}
      {data && tab === 6 && <History items={items} data={data} Table={Table} />}
      {data && tab === 1 && (
        <section className="card p-4">
          <Table head={["ID", "Tanggal", "Toko", "Produk", "Order", "Realisasi", "Sisa", "Harga", "Potensi", "Status", "Tanggal realisasi", ""]} rows={items.map((i) => [
            i.o.order_number, i.orderDate, i.toko, i.produk, `${i.qty} ${i.unit ?? ""}`, i.fulfilled, i.pending, i.price == null ? "-" : rp(i.price), i.lost == null ? "-" : rp(i.lost), i.status,
            data.allocations.filter((a: any) => a.itemId === i.id).map((a: any) => `${a.date} (${a.qty})`).join(", "),
            <span key="act" className="flex gap-3">{i.status !== "CANCELLED" && <button key="c" onClick={() => { const reason = window.prompt("Alasan membatalkan seluruh order ini?"); if (reason) run(() => api("master", { action: "cancel", orderId: i.o.id, reason })); }}>Batalkan</button>}</span>,
          ])} />
        </section>
      )}
      {data && tab === 2 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <p className="lg:col-span-3 text-xl">Total terhitung: {rp(items.reduce((s, i) => s + (i.lost ?? 0), 0))} <span className="text-sm text-slate-400">· {items.filter((i) => i.pending > 0 && i.lost == null && i.status !== "CANCELLED").length} item belum bisa dihitung</span></p>
          {(["toko", "produk", "area"] as const).map((k) => <section key={k} className="card p-4"><Table head={[k.toUpperCase(), "Potensi"]} rows={rank(k)} /></section>)}
        </div>
      )}
      {data && tab === 7 && (
        <section className="card space-y-4 p-4">
          <h2 className="font-medium">Data Quality</h2>
          <Table head={["Masalah", "Jumlah"]} rows={[["Baris tanpa satuan (maks. 100)", data.queue.length], ["Baris tanpa tanggal valid", data.badDates],
            ...["UNIT_REVIEW", "PRODUCT_REVIEW", "CUSTOMER_REVIEW"].map((s) => ["Item " + s, data.items.filter((i: any) => i.status === s).length]),
            ["Item tanpa harga", data.items.filter((i: any) => i.price == null).length]]} />
          <Table head={["Jenis", "Dari", "Ke", "Status", ""]} rows={([
            ...data.productAliases.map((a: any) => ["product_aliases", "Alias produk", a, a.alias_name, nama("products", a.product_id)]),
            ...data.customerAliasRows.map((a: any) => ["customer_aliases", "Alias toko", a, a.alias_name, nama("customers", a.customer_id)]),
            ...data.conversions.map((a: any) => ["product_unit_conversions", "Konversi", a, `1 ${a.source_unit} ${nama("products", a.product_id)}`, `${Number(a.conversion_factor)} ${a.base_unit}`]),
          ] as any[]).map(([table, jenis, a, dari_, ke]) => [jenis, dari_, ke, a.active ? "Aktif" : "Nonaktif",
            <button key="t" onClick={() => run(() => api("master", { action: "toggle", table, id: a.id, active: !a.active }))}>{a.active ? "Nonaktifkan" : "Aktifkan"}</button>])} />
        </section>
      )}
      {data && tab === 3 && (
        <section className="card p-4">
          <p className="mb-3 text-sm text-slate-400">Menampilkan {data.queue.length} transaksi terbaru yang menunggu (maks. 100). Satuan dasar diisi sekali per produk; isi “1 satuan ini = … satuan dasar” bila berbeda.</p>
          <Table head={["Tanggal", "Toko", "Produk", "Qty", "Nilai per qty", "Satuan baris", "Satuan dasar", "Konversi"]} rows={data.queue.slice(0, 100).map((q: any) => {
            const base = data.products.find((p: any) => p.id === q.productId)?.base_unit ?? "";
            return [q.date, q.customer, q.product, q.qty, q.perQty == null ? "-" : rp(q.perQty),
              <Units key="r" value="" onPick={(unit) => run(() => api("master", { action: "rowunit", rowId: q.rowId, unit }))} />,
              <Units key="b" value={base} onPick={(unit) => unit && run(() => api("master", { action: "unit", productId: q.productId, unit }))} />,
              <button key="k" onClick={() => { const [unit, factor] = (window.prompt(`Contoh: KARTON=24 (dalam ${base || "satuan dasar"})`) ?? "").split("="); if (factor) run(() => api("master", { action: "conversion", productId: q.productId, unit: unit.trim().toUpperCase(), factor: Number(factor) })); }}>Atur</button>];
          })} />
        </section>
      )}
    </div>
  );
}
