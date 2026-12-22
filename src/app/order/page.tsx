"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useCallback, useEffect, useState } from "react";
import { FilterPills, FilterSearch } from "@/components/FilterBar";
import BrandLogo from "@/components/BrandLogo";
import PageHeader from "@/components/PageHeader";
import { norm } from "@/lib/order/engine";
import { DateInput } from "./DateInput";
import { OrderList } from "./OrderList";
import { AreaFilter, diArea } from "./Nilai";
import { Pending } from "./Pending";
import { Pick } from "./Pick";

const api = async (url: string, body?: unknown) => {
  const r = await fetch(`/api/order/${url}`, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
};
const field = "h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-sm outline-none [&>option]:bg-slate-900";
const card = "space-y-3 rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-5";
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const jam = (t?: string) => (t ? new Date(t).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "belum pernah");

export default function OrderPage() {
  const [tab, setTab] = useState("input");
  const [lists, setLists] = useState<any>(null);
  const [msg, setMsg] = useState("Memuat…");
  const [sync, setSync] = useState("");
  const [toast, setToast] = useState<{ text: string; gagal?: boolean } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.gagal ? 8000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);
  const [cari, setCari] = useState("");
  const [toko, setToko] = useState("");
  const [area, setArea] = useState("");
  const [hasil, setHasil] = useState<any>(null);
  const [form, setForm] = useState({ customerId: "", orderDate: today(), rawMessage: "" });
  const [lines, setLines] = useState<any[]>([]);

  const find = useCallback(async (id: string) => setHasil(id ? await api(`orders?id=${id}`) : null), []);
  const perbarui = useCallback(async (paksa: boolean) => {
    const last = (await api("sync")).last as string | undefined;
    if (!paksa && last && Date.now() - Date.parse(last) < 15 * 60_000) return setSync(`Data penjualan: ${jam(last)}`);
    setSync("Mengambil penjualan terbaru dari spreadsheet…");
    const log = await api("sync", {});
    setToast({ text: `Sinkronisasi selesai: ${log.rows_new} baris baru, ${log.rows_updated} diperbarui.` });
    setSync(`Data penjualan: ${jam(new Date().toISOString())}`);
    setLists(await api("master", { action: "lists" }));
  }, []);
  useEffect(() => {
    api("master", { action: "lists" }).then((l) => { setLists(l); setMsg(""); }).catch((e) => setMsg(e.message));
    Promise.resolve().then(() => perbarui(false)).catch((e) => { setSync("Gagal memperbarui data"); setToast({ text: `Gagal sinkron: ${e.message}`, gagal: true }); });
  }, [perbarui]);
  useEffect(() => {
    let aktif = true; // jawaban lama diabaikan bila toko sudah berganti
    if (toko) api(`orders?id=${toko}`).then((r) => { if (aktif) setHasil(r); }).catch((e) => setMsg(e.message));
    return () => { aktif = false; };
  }, [toko, sync]);

  const run = async (fn: () => Promise<unknown>, done = "") => {
    setMsg("Memproses…");
    try { await fn(); setMsg(""); if (done) setToast({ text: done }); } catch (e) { setMsg(""); setToast({ text: (e as Error).message, gagal: true }); }
  };
  const produk = (id: string) => lists?.products.find((p: any) => p.id === id);
  const edit = (n: number, patch: object) => setLines((l) => l.map((x, i) => (i === n ? { ...x, ...patch } : x)));
  // beberapa pesan sekaligus: tiap pesan diawali "Order ...", diproses satu per satu
  const blocks = form.rawMessage.split(/\n(?=\s*order\b)/i);

  const analisis = () => run(async () => {
    const parsed = await api("master", { action: "parse", message: blocks[0] });
    // tebak toko dari baris pembuka "Order <nama toko>"
    const head = norm(blocks[0].match(/^\s*order\s+([^:\n]+)/i)?.[1] ?? "");
    const hit = head && (lists.customers.find((c: any) => norm(c.name) === head)?.id ?? lists.customerAliases[head]);
    if (hit) setForm((f) => ({ ...f, customerId: hit }));
    setLines(parsed.map((l: any) => ({ ...l, productId: l.match.id ?? "", unit: l.unit ?? produk(l.match.id)?.base_unit ?? null })));
  }, "Periksa lalu simpan.");

  const simpan = () => run(async () => {
    await api("orders", { ...form, rawMessage: blocks[0], items: lines.map((l) => ({ productId: l.productId, rawName: l.name, qty: l.qty, unit: l.unit })) });
    // ingat koreksi di latar belakang supaya layar tidak menunggu
    const head = blocks[0].match(/^\s*order\s+([^:\n]+)/i)?.[1]?.trim();
    void Promise.allSettled([
      ...lines.filter((l) => l.match.status !== "COCOK" && l.name).map((l) => api("master", { action: "alias", alias: l.name, productId: l.productId })),
      ...(head ? [api("master", { action: "customerAlias", alias: head, customerId: form.customerId })] : []),
    ]);
    setHasil(null); setToko(form.customerId);
    setLists((l: any) => ({ ...l, orderToko: [...new Set([...l.orderToko, form.customerId])] }));
    setLines([]); setForm({ customerId: "", orderDate: form.orderDate, rawMessage: blocks.slice(1).join("\n") });
    if (blocks.length === 1) setTab("cek");
  }, "Order berhasil disimpan.");

  // semua kata yang diketik harus ada di nama toko, urutan bebas
  const kata = norm(cari).split(" ").filter(Boolean);
  const punya = new Set<string>(lists?.orderToko ?? []);
  const cocok: any[] = (lists?.customers ?? []).filter((c: any) => kata.length > 0 && diArea(c, area) && kata.every((k) => norm(c.name).includes(k)))
    .sort((a: any, b: any) => Number(punya.has(b.id)) - Number(punya.has(a.id)) || a.name.localeCompare(b.name));

  const items = (hasil?.items ?? []).map((i: any) => {
    const o = hasil.orders.find((x: any) => x.id === hasil.itemOrder[i.id]);
    return { ...i, o, toko: lists?.customers.find((c: any) => c.id === i.customerId)?.name ?? "?", produk: produk(i.productId)?.name ?? "?" };
  });

  return (
    <div className="page-redesign module-workspace relative mx-auto max-w-3xl space-y-4 py-4 sm:py-6">
      <PageHeader crumb="Order" title="Order" sub={sync || msg}>
        <button className="btn-ghost" onClick={() => run(() => perbarui(true))}>↻ Perbarui data</button>
      </PageHeader>
      <FilterPills id="order-tab" size="sm" className="w-full [&>*]:flex-1 [&>*]:justify-center" value={tab} onChange={setTab} items={[{ key: "input", label: "Input Order" }, { key: "cek", label: "Cek Order" }, { key: "pending", label: "Pending" }]} />
      {msg && <p className="text-sm text-slate-400">{msg}</p>}

      {lists && tab === "input" && (
        <section className={card}>
          <p className="text-sm font-semibold">1. Tempel pesan</p>
          <textarea className={`${field} !h-44 w-full py-3`} placeholder={"Tempel pesan WhatsApp di sini\nOrder Nama Toko:\nBolt ikan 10 pcs"} value={form.rawMessage} onChange={(e) => { setForm({ ...form, rawMessage: e.target.value }); setLines([]); }} />
          <button className="btn-ink" disabled={!form.rawMessage.trim()} onClick={analisis}>Rapikan otomatis</button>
          {lines.length > 0 && <>
            <p className="border-t border-white/10 pt-3 text-sm font-semibold">2. Periksa {lines.length} barang lalu simpan</p>
            <div className="flex flex-wrap gap-2">
              <Pick options={lists.customers} value={form.customerId} placeholder="Pilih toko" onPick={(customerId) => setForm((f) => ({ ...f, customerId }))} />
              <DateInput value={form.orderDate} onChange={(orderDate) => setForm((f) => ({ ...f, orderDate }))} />
            </div>
            {lines.map((l, n) => (
              <div key={n} className="space-y-2 border-t border-white/10 pt-3">
                <p className="text-sm text-slate-400">“{l.raw ?? "baris baru"}” {l.productId ? "✓" : "⚠ pilih produknya"}</p>
                {l.productId && <BrandLogo brand={produk(l.productId)?.brand ?? ""} size={28} />}
                <Pick options={lists.products} value={l.productId} placeholder="Pilih produk" onPick={(productId) => edit(n, { productId, unit: l.unit ?? produk(productId)?.base_unit ?? null })} />
                {!l.productId && l.match.suggestions.slice(0, 3).map((s: any) => <button key={s.id} className="btn-ghost mr-2" onClick={() => edit(n, { productId: s.id })}>{s.name}</button>)}
                <div className="flex gap-2">
                  <input type="number" min="0" placeholder="Qty" className={`${field} w-24`} value={l.qty ?? ""} onChange={(e) => edit(n, { qty: Number(e.target.value) })} />
                  <button className="btn-ghost" onClick={() => setLines(lines.filter((_, i) => i !== n))}>Hapus</button>
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" onClick={() => setLines([...lines, { name: "", qty: null, unit: null, productId: "", match: { suggestions: [], status: "MANUAL" } }])}>+ Baris</button>
              <button className="btn-ink" disabled={msg === "Memproses…" || !form.customerId || !form.orderDate || lines.some((l) => !l.productId || !(l.qty > 0))} onClick={simpan}>{msg === "Memproses…" ? "Menyimpan…" : "Simpan order"}</button>
            </div>
          </>}
        </section>
      )}

      {lists && tab === "cek" && !toko && <>
        <FilterSearch className="w-full" value={cari} onChange={setCari} placeholder="🔍 Ketik nama toko…" />
        <AreaFilter id="area-cek" customers={lists.customers} value={area} onChange={setArea} />
        {cocok.length === 0 && <p className="text-center text-sm text-slate-400">{kata.length ? "Toko tidak ditemukan." : "Ketik nama toko untuk mencari."}</p>}
        <div className="space-y-2">
          {cocok.slice(0, 30).map((c) => (
            <button key={c.id} className="flex w-full justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left" onClick={() => { setHasil(null); setToko(c.id); }}>
              <span>{c.name}</span><span className="shrink-0 text-xs text-slate-400">{punya.has(c.id) ? "ada order ›" : "belum ada order"}</span>
            </button>
          ))}
        </div>
      </>}
      {lists && tab === "cek" && toko && <>
        <button className="btn-ghost" onClick={() => { setToko(""); setHasil(null); }}>← Cari toko lain</button>
        <h2 className="text-xl font-medium">{lists.customers.find((c: any) => c.id === toko)?.name}</h2>
        {hasil ? <OrderList items={items} data={{ ...hasil, products: lists.products }} send={(url, body) => run(async () => { await api(url, body); await find(toko); }, ({ delete: "Order dihapus.", cancel: "Order dibatalkan." } as Record<string, string>)[(body as { action: string }).action] ?? "Perubahan disimpan.")} /> : <p className="text-sm text-slate-400">Memuat order…</p>}
      </>}
      {lists && tab === "pending" && <Pending lists={lists} versi={sync} />}
      {toast && (
        <div role="status" className={`fixed inset-x-4 bottom-28 z-[100] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-xl ${toast.gagal ? "bg-rose-600" : "bg-emerald-600"}`}>
          <span>{toast.gagal ? "✕" : "✓"} {toast.text}</span>
          <button aria-label="Tutup" onClick={() => setToast(null)}>×</button>
        </div>
      )}
    </div>
  );
}
