"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Dashboard, Demand, History, downloadCsv } from "./Reports";
import { FilterBar, FilterGroup, FilterMulti, FilterPills, FilterSearch } from "@/components/FilterBar";
import DateRangePicker from "@/components/DateRangePicker";
import { OrderList, STATUS } from "./OrderList";
import { Pick } from "./Pick";
import { Table } from "./Table";
import { UNIT_LIST } from "@/lib/order/engine";

const api = async (url: string, body?: unknown) => {
  const r = await fetch(`/api/order/${url}`, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
};
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const field = "h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-sm outline-none focus:border-indigo-400/60 [&>option]:bg-slate-900";
const TABS = ["Input WhatsApp", "Order & Pending", "Lost Sales", "Review Satuan", "Dashboard", "Produk", "Riwayat Toko", "Master Data"];

const Units = ({ value, onPick }: { value: string; onPick: (u: string) => void }) => (
  <select className={field} value={value} onChange={(e) => onPick(e.target.value)}>
    <option value="">satuan?</option>{UNIT_LIST.map((u) => <option key={u}>{u}</option>)}
  </select>
);

export default function OrderPage() {
  const [tab, setTab] = useState(4);
  const [dari, setDari] = useState("");
  const [status, setStatus] = useState<string[]>([]);
  const [toko, setToko] = useState("");
  const [area, setArea] = useState<string[]>([]);
  const [sampai, setSampai] = useState("");
  const [alias, setAlias] = useState("");
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState("Memuat…");
  const [cari, setCari] = useState("");
  const [form, setForm] = useState({ customerId: "", orderDate: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }), rawMessage: "", notes: "" });
  const [lines, setLines] = useState<any[]>([]);

  const load = useCallback(async () => {
    const [lists, orders, queue] = await Promise.all([api("master", { action: "lists" }), api("orders"), api("master").catch(() => [])]);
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
  }).filter((i: any) => (!status.length || status.includes(i.status)) && (!toko || i.customerId === toko) && (!area.length || area.includes(i.area)) && (!dari || i.orderDate >= dari) && (!sampai || i.orderDate <= sampai) && `${i.toko} ${i.produk} ${i.o.order_number} ${i.status} ${i.area}`.toLowerCase().includes(cari.toLowerCase()));

  const rank = (key: "toko" | "produk" | "area") => {
    const sum: Record<string, number> = {};
    for (const i of items) if (i.lost) { const k = key === "area" ? data.customers.find((c: any) => c.id === i.customerId)?.area || "?" : i[key]; sum[k] = (sum[k] ?? 0) + i.lost; }
    return Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => [k, rp(v)]);
  };
  // beberapa pesan: tiap pesan diawali "Order ...", diproses satu per satu
  const blocks = form.rawMessage.split(/\n(?=\s*order\b)/i);
  const suggest = (id: string) => { const x = data?.products.find((v: any) => v.id === id); return x && !x.mixed_unit ? x.base_unit : null; };
  const edit = (n: number, patch: object) => setLines((l) => l.map((x, i) => (i === n ? { ...x, ...patch } : x)));

  return (
    <div className="page-redesign module-workspace relative space-y-7 py-5 sm:py-7">
      <PageHeader crumb="Order Management" title="Order" sub={msg}>
        <button className="btn-ink rounded-full px-4 py-2 text-sm" onClick={() => run(() => api("sync", {}), "Sinkronisasi selesai.")}>Sync Data Penjualan</button>
      </PageHeader>
      <FilterPills id="order-tab" size="sm" className="w-fit max-w-full !rounded-2xl" value={String(tab)} onChange={(v) => setTab(Number(v))} items={[4, 0, 1, 2, 5, 6, 3, 7].map((i) => ({ key: String(i), label: TABS[i] }))} />
      {data && tab === 0 && (
        <section className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] space-y-3 p-5">
          <div className="flex flex-wrap gap-2">
            <Pick options={data.customers} value={form.customerId} placeholder="Ketik nama toko" onPick={(customerId) => setForm((f) => ({ ...f, customerId }))} />
            <input className={field} placeholder="Nama toko di WhatsApp" value={alias} onChange={(e) => { setAlias(e.target.value); const hit = data.customerAliases[e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()]; if (hit) setForm({ ...form, customerId: hit }); }} />
            <input type="date" className={field} value={form.orderDate} onChange={(e) => setForm({ ...form, orderDate: e.target.value })} />
            <input className={field} placeholder="Catatan" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <textarea className={`${field} !h-44 w-full py-3`} rows={6} placeholder="Tempel pesan WhatsApp" value={form.rawMessage} onChange={(e) => { setForm({ ...form, rawMessage: e.target.value }); setLines([]); }} />
          <button className="btn-ghost rounded-full px-4 py-2 text-sm" onClick={() => run(async () => setLines((await api("master", { action: "parse", message: blocks[0] })).map((l: any) => ({ ...l, productId: l.match.id ?? "", unit: l.unit ?? suggest(l.match.id), save: false }))), "Periksa hasil di bawah.")}>Analisis Pesan</button>
          {blocks.length > 1 && <span className="ml-2 text-sm">{blocks.length} pesan; dianalisis satu per satu, pilih toko untuk tiap pesan.</span>}
          <button className="btn-ghost ml-2 rounded-full px-4 py-2 text-sm" onClick={() => setLines([...lines, { name: "(manual)", qty: null, unit: null, productId: "", save: false, match: { suggestions: [], status: "MANUAL" } }])}>Tambah baris</button>
          {lines.length > 0 && <>
            <Table head={["Dari WhatsApp", "Produk resmi", "Qty", "Satuan", "Status", "Simpan alias", ""]} rows={lines.map((l, n) => [
              l.name,
              <div key="p" className="space-y-1">
                <Pick options={data.products} value={l.productId} placeholder="Ketik nama produk" onPick={(productId) => edit(n, { productId, unit: l.unit ?? suggest(productId) })} />
                {!l.productId && l.match.suggestions.slice(0, 3).map((x: any) => <button key={x.id} className="block text-xs underline" onClick={() => edit(n, { productId: x.id })}>Saran: {x.name}</button>)}
              </div>,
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
      {data && tab !== 0 && tab !== 3 && tab !== 7 && (
        <FilterBar>
          <FilterGroup label="Periode">
            <DateRangePicker dari={dari} sampai={sampai} max={data.orders.map((o: any) => o.order_date).sort().at(-1) ?? new Date().toISOString().slice(0, 10)} adaData={new Set<string>(data.orders.map((o: any) => o.order_date))} onChange={(a, b) => { setDari(a); setSampai(b); }} />
          </FilterGroup>
          <FilterGroup label="Filter">
            <FilterMulti label="Status" values={status} onChange={setStatus} options={Object.entries(STATUS).map(([value, v]) => ({ value, label: v[0] }))} />
            <FilterMulti label="Area" values={area} onChange={setArea} options={[...new Set(data.customers.map((c: any) => c.area).filter(Boolean) as string[])].sort().map((value) => ({ value }))} />
          </FilterGroup>
          <FilterGroup label="Toko"><Pick options={data.customers} value={toko} placeholder="Semua toko" onPick={setToko} /></FilterGroup>
          <FilterSearch className="basis-full" value={cari} onChange={setCari} placeholder="🔍 Cari toko / produk / nomor order…" />
          <button className="btn-ghost" onClick={() => { setCari(""); setStatus([]); setArea([]); setToko(""); setDari(""); setSampai(""); }}>Reset</button>
          <button className="btn-ghost" onClick={() => downloadCsv([["ID", "Tanggal", "Toko", "Area", "Produk", "Order", "Satuan", "Realisasi", "Sisa", "Harga", "Potensi", "Status"], ...items.map((i) => [i.o.order_number, i.orderDate, i.toko, i.area, i.produk, i.qty, i.unit, i.fulfilled, i.pending, i.price, i.lost, i.status])])}>Ekspor CSV</button>
        </FilterBar>
      )}
      {data && tab === 4 && <Dashboard items={items} allocations={data.allocations} />}
      {data && tab === 5 && <Demand items={items} Table={Table} />}
      {data && tab === 6 && <History items={items} data={data} Table={Table} />}
      {data && tab === 1 && <OrderList items={items} data={data} send={(url, body) => run(() => api(url, body))} />}
      {data && tab === 2 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <p className="lg:col-span-3 text-xl">Total terhitung: {rp(items.reduce((s, i) => s + (i.lost ?? 0), 0))} <span className="text-sm text-slate-400">· {items.filter((i) => i.pending > 0 && i.lost == null && i.status !== "CANCELLED").length} item belum bisa dihitung</span></p>
          {(["toko", "produk", "area"] as const).map((k) => <section key={k} className="space-y-3"><Table head={[k.toUpperCase(), "Potensi"]} rows={rank(k)} /></section>)}
        </div>
      )}
      {data && tab === 7 && (
        <section className="space-y-4">
          <h2 className="font-medium">Data Quality</h2>
          <Table head={["Masalah", "Jumlah"]} rows={[["Baris tanpa satuan (maks. 100)", data.queue.length], ["Baris tanpa tanggal valid", data.badDates],
            ...["UNIT_REVIEW", "PRODUCT_REVIEW", "CUSTOMER_REVIEW"].map((s) => ["Item " + s, data.items.filter((i: any) => i.status === s).length]),
            ["Item tanpa harga", data.items.filter((i: any) => i.price == null).length]]} />
          <Table head={["Jenis", "Dari", "Ke", "Status", "", ""]} rows={([
            ...data.productAliases.map((a: any) => ["product_aliases", "Alias produk", a, a.alias_name, nama("products", a.product_id)]),
            ...data.customerAliasRows.map((a: any) => ["customer_aliases", "Alias toko", a, a.alias_name, nama("customers", a.customer_id)]),
            ...data.conversions.map((a: any) => ["product_unit_conversions", "Konversi", a, `1 ${a.source_unit} ${nama("products", a.product_id)}`, `${Number(a.conversion_factor)} ${a.base_unit}`]),
          ] as any[]).map(([table, jenis, a, dari_, ke]) => [jenis, dari_, ke, a.active ? "Aktif" : "Nonaktif",
            <button key="t" onClick={() => run(() => api("master", { action: "toggle", table, id: a.id, active: !a.active }))}>{a.active ? "Nonaktifkan" : "Aktifkan"}</button>,
            <button key="h" className="text-rose-500" onClick={() => { if (window.confirm("Hapus permanen?")) run(() => api("edit", { action: "removeMaster", table, id: a.id })); }}>Hapus</button>])} />
        </section>
      )}
      {data && tab === 3 && (
        <section className="space-y-3">
          <p className="mb-3 text-sm text-slate-400">Menampilkan {data.queue.length} transaksi terbaru yang menunggu (maks. 100). Satuan dasar diisi sekali per produk; isi “1 satuan ini = … satuan dasar” bila berbeda.</p>
          <button className="btn-ink mb-3" onClick={() => { if (window.confirm("Jadikan PCS sebagai satuan dasar untuk semua produk non-wetfood yang belum punya satuan? Lakukan hanya bila penjualannya memang dicatat per pcs.")) run(() => api("master", { action: "bulkUnit", unit: "PCS" }), "Satuan dasar diisi."); }}>Isi PCS untuk semua non-wetfood</button>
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
