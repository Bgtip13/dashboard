"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import PageHeader from "@/components/PageHeader";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FilterPills, FilterSearch } from "@/components/FilterBar";
import { norm } from "@/lib/order/engine";
import { DateInput } from "./DateInput";
import { OrderList } from "./OrderList";
import { AreaFilter, diArea } from "./Nilai";
import { Pending } from "./Pending";
import { ProductPicker } from "./ProductPicker";
import { ambilPending, buangCache, simpanan } from "./data";
import { Kosong, Ringkasan } from "./Ringkasan";
import { Revisi } from "./Revisi";
import { Harian } from "./Harian";
import { Varian } from "./Varian";
import { Pick } from "./Pick";

let urut = 0;
const DRAF = "pcp-order-draf";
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
  const [tab, setTab] = useState("ringkasan");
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
  const [cek, setCek] = useState(false);
  const [varian, setVarian] = useState(-1);
  const [perlu, setPerlu] = useState(0);

  // draf otomatis di perangkat ini, supaya tidak hilang bila pindah menu atau halaman tertutup
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const d = JSON.parse(localStorage.getItem(DRAF) ?? "null");
        if (d?.form) {
          setForm(d.form);
          setLines((d.lines ?? []).map((l: any) => ({ ...l, key: `d-${++urut}` })));
          setTab("input");
          setToast({ text: "Draf order sebelumnya dipulihkan." });
        }
      } catch { /* draf rusak diabaikan */ }
      setSiap(true);
    });
  }, []);
  useEffect(() => {
    if (!siap) return;
    try {
      if (form.rawMessage || form.customerId || lines.length) localStorage.setItem(DRAF, JSON.stringify({ form, lines }));
      else localStorage.removeItem(DRAF);
    } catch { /* penyimpanan browser penuh atau diblokir */ }
  }, [siap, form, lines]);

  // hitungan revisi diperbarui setiap pindah tab atau ada perubahan
  useEffect(() => {
    api("revisi?hitung=1").then((r) => setPerlu(r.barang)).catch(() => {});
  }, [tab, toast]);

  const find = useCallback(async (id: string) => setHasil(id ? await api(`orders?id=${id}`) : null), []);
  // sinkron hanya lewat tombol
  const perbarui = async () => {
    setSync("Mengambil penjualan terbaru dari spreadsheet…");
    try {
      const log = await api("sync", {});
      buangCache();
      setSync(`Data penjualan: ${jam(new Date().toISOString())}`);
      setToast({ text: `Sinkronisasi selesai: ${log.rows_new} baris baru, ${log.rows_updated} diperbarui.` });
      setLists(await api("master", { action: "lists" }));
    } catch (e) {
      setSync("Gagal sinkron");
      setToast({ text: `Gagal sinkron: ${(e as Error).message}`, gagal: true });
    }
  };
  useEffect(() => {
    if (simpanan.lists) Promise.resolve().then(() => { setLists(simpanan.lists); setMsg(""); });
    ambilPending().catch(() => {});
    api("master", { action: "lists" }).then((l) => { setLists(l); setMsg(""); if (l.masterError) setToast({ text: l.masterError, gagal: true }); }).catch((e) => setMsg(e.message));
    api("sync").then((r) => setSync(`Data penjualan: ${jam(r.last)}`)).catch(() => {});
  }, []);
  useEffect(() => { if (lists) simpanan.lists = lists; }, [lists]);
  useEffect(() => {
    let aktif = true; // jawaban lama diabaikan bila toko sudah berganti
    if (toko) api(`orders?id=${toko}`).then((r) => { if (aktif) setHasil(r); }).catch((e) => { if (aktif) setToast({ text: `Gagal memuat order: ${e.message}. Pilih toko lagi.`, gagal: true }); });
    return () => { aktif = false; };
  }, [toko, sync]);

  const run = async (fn: () => Promise<unknown>, done = "") => {
    setMsg("Memproses…");
    try { await fn(); buangCache(); setMsg(""); if (done) setToast({ text: done }); } catch (e) { setMsg(""); setToast({ text: (e as Error).message, gagal: true }); }
  };
  const produk = (id: string) => lists?.products.find((p: any) => p.id === id);
  const edit = (n: number, patch: object) => setLines((l) => l.map((x, i) => (i === n ? { ...x, ...patch } : x)));
  // beberapa pesan sekaligus: tiap pesan diawali "Order ...", diproses satu per satu
  const blocks = form.rawMessage.split(/\n(?=\s*order\b)/i);

  const analisis = () => {
    if (lines.length && !window.confirm("Rapikan ulang akan mengganti koreksi yang sudah dibuat. Lanjutkan?")) return;
    void run(async () => {
    setCek(false);
    const parsed = await api("master", { action: "parse", message: blocks[0] });
    // tebak toko dari baris pembuka "Order <nama toko>"
    const head = norm(blocks[0].match(/^\s*order\s+([^:\n]+)/i)?.[1] ?? "");
    const hit = head && (lists.customers.find((c: any) => norm(c.name) === head)?.id ?? lists.customerAliases[head]);
    if (hit) setForm((f) => ({ ...f, customerId: hit }));
    setLines(parsed.map((l: any, n: number) => ({ ...l, key: `${Date.now()}-${n}`, productId: l.match.id ?? "", unit: l.unit ?? produk(l.match.id)?.base_unit ?? null })));
  }, "Periksa lalu simpan.");
  };

  // daftar isian yang belum lengkap, urut dari atas
  const masalah = [
    ...(!form.customerId ? [{ id: "isi-toko", text: "Toko belum dipilih" }] : []),
    ...(!form.orderDate ? [{ id: "isi-toko", text: "Tanggal order belum benar" }] : []),
    ...lines.flatMap((l, n) => {
      const kurang = [!l.productId && !l.mix && "nama barang belum dipilih", !(l.qty > 0) && "qty belum diisi"].filter(Boolean);
      return kurang.length ? [{ id: `baris-${n}`, text: `No. ${n + 1} (${l.raw ?? "baris tambahan"}): ${kurang.join(" dan ")}` }] : [];
    }),
  ];
  const baris = () => ({ key: `m-${++urut}`, name: "", qty: null, unit: null, productId: "", match: { suggestions: [], status: "MANUAL" } });
  const sisip = (n: number, baru: any[]) => setLines((l) => [...l.slice(0, n + 1), ...baru, ...l.slice(n + 1)]);
  const keSana = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  const periksa = () => {
    setCek(masalah.length > 0);
    if (!masalah.length) return void simpan();
    setToast({ text: `Belum bisa disimpan: ${masalah.length} bagian belum lengkap.`, gagal: true });
    keSana(masalah[0].id);
  };

  const simpan = () => run(async () => {
    await api("orders", { ...form, rawMessage: blocks[0], items: lines.map((l) => ({ productId: l.mix ? null : l.productId, rawName: l.mix ? l.label || l.raw || "Mix" : l.name, qty: l.qty, unit: l.unit })) });
    // ingat koreksi di latar belakang supaya layar tidak menunggu
    const head = blocks[0].match(/^\s*order\s+([^:\n]+)/i)?.[1]?.trim();
    void Promise.allSettled([
      ...lines.filter((l) => !l.mix && l.match.status !== "COCOK" && l.name).map((l) => api("master", { action: "alias", alias: l.name, productId: l.productId })),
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
    return { ...i, o, toko: lists?.customers.find((c: any) => c.id === i.customerId)?.name ?? "?", produk: produk(i.productId)?.name ?? `MIX: ${i.label}` };
  });

  return (
    <div className="page-redesign module-workspace relative space-y-5 py-5 sm:py-7">
      <PageHeader crumb="CRM / Order" title="Order Toko" sub={sync || msg || "Order WhatsApp dan realisasinya"}>
        <button className="btn-ink" disabled={sync.startsWith("Mengambil")} onClick={() => perbarui()}>{sync.startsWith("Mengambil") ? "Menyinkronkan…" : "↻ Sinkron"}</button>
      </PageHeader>
      <FilterPills id="order-tab" size="sm" className="w-full !flex-nowrap overflow-x-auto sm:w-fit [&>*]:flex-1 [&>*]:justify-center [&>*]:whitespace-nowrap [&>*]:!px-1 max-sm:[&>*]:!text-xs sm:[&>*]:!px-6" value={tab} onChange={setTab} items={[{ key: "ringkasan", label: "Ringkasan" }, { key: "input", label: "Input" }, { key: "cek", label: "Cek" }, { key: "pending", label: "Pending" }, { key: "harian", label: "Harian" }, { key: "revisi", label: perlu ? `Revisi (${perlu})` : "Revisi" }]} />
      {msg && <p className="text-sm text-slate-400">{msg}</p>}

      {lists && tab === "input" && (
        <section className={card}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">1. Tempel pesan</p>
            {(form.rawMessage || lines.length > 0) && <button className="text-xs text-rose-500 underline" onClick={() => { if (window.confirm("Hapus draf order ini?")) { setLines([]); setCek(false); setForm({ customerId: "", orderDate: today(), rawMessage: "" }); } }}>Hapus draf</button>}
          </div>
          {(form.rawMessage || lines.length > 0) && <p className="text-xs text-slate-400">Draf tersimpan otomatis di perangkat ini.</p>}
          <textarea className={`${field} !h-44 w-full py-3`} placeholder={"Tempel pesan WhatsApp di sini\nOrder Nama Toko:\nBolt ikan 10 pcs"} value={form.rawMessage} onChange={(e) => setForm({ ...form, rawMessage: e.target.value })} />
          <button className="btn-ink" disabled={!form.rawMessage.trim()} onClick={analisis}>Rapikan otomatis</button>
          {lines.length > 0 && <>
            <p className="border-t border-white/10 pt-3 text-sm font-semibold">2. Periksa {lines.length} barang lalu simpan</p>
            <div id="isi-toko" className={`flex flex-wrap gap-2 rounded-2xl ${cek && (!form.customerId || !form.orderDate) ? "p-2 ring-2 ring-rose-500" : ""}`}>
              <Pick options={lists.customers} value={form.customerId} placeholder="Pilih toko" onPick={(customerId) => setForm((f) => ({ ...f, customerId }))} />
              <DateInput value={form.orderDate} onChange={(orderDate) => setForm((f) => ({ ...f, orderDate }))} />
            </div>
            <div className="space-y-2">
              {lines.map((l, n) => (
                <div key={l.key ?? n} id={`baris-${n}`} className={`space-y-2 rounded-2xl border p-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)_19rem] lg:items-start lg:gap-4 lg:space-y-0 ${cek && ((!l.productId && !l.mix) || !(l.qty > 0)) ? "border-rose-500 ring-2 ring-rose-500/40" : "border-white/10"}`}>
                  {cek && ((!l.productId && !l.mix) || !(l.qty > 0)) && <p role="alert" className="col-span-full text-xs font-semibold text-rose-500">⚠ {[!l.productId && !l.mix && "Pilih nama barang", !(l.qty > 0) && "Isi qty"].filter(Boolean).join(" · ")}</p>}
                  <div className="flex items-start gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-500/20 text-xs">{n + 1}</span>
                    <p className="min-w-0 flex-1 break-words text-base font-semibold">{l.raw ?? "Baris tambahan"}</p>
                    <button className="shrink-0 px-1 text-xs text-rose-500" onClick={() => setLines(lines.filter((_, i) => i !== n))}>Hapus</button>
                  </div>
                  <div className="space-y-2">
                    {l.mix ? <input aria-label="Keterangan mix" className={`${field} w-full`} placeholder="Contoh: Pasir Junior 25L" value={l.label ?? ""} onChange={(e) => edit(n, { label: e.target.value })} />
                      : <ProductPicker products={lists.products} raw={l.name} value={l.productId} onPick={(productId) => edit(n, { productId })} />}
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={!!l.mix} onChange={(e) => edit(n, { mix: e.target.checked, label: l.label ?? l.name ?? "" })} />Mix varian (direvisi setelah faktur)</label>
                  </div>
                  <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm">Qty
                    <input type="number" min="0" className={`${field} w-28`} value={l.qty ?? ""} onChange={(e) => edit(n, { qty: Number(e.target.value) })} />
                  </label>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button className="btn-ghost" onClick={() => sisip(n, [baris()])}>+ Baris di bawah</button>
                    <button className="btn-ghost" onClick={() => setVarian(n)}>+ Semua varian</button>
                  </div>
                  </div>
                  {varian === n && <div className="col-span-full"><Varian products={lists.products} onTutup={() => setVarian(-1)} onTambah={(ids, qty) => {
                    const raw = l.raw;
                    const baru = ids.map((productId) => ({ ...baris(), raw, qty, productId }));
                    // kartu asal yang belum diisi digantikan oleh variannya
                    if (l.productId) sisip(n, baru); else setLines((x) => [...x.slice(0, n), ...baru, ...x.slice(n + 1)]);
                    setVarian(-1);
                  }} /></div>}
                </div>
              ))}
            </div>
            {cek && masalah.length > 0 && (
              <div className="rounded-2xl border border-rose-500/50 bg-rose-500/10 p-3 text-sm">
                <p className="font-semibold text-rose-500">Lengkapi dulu ({masalah.length}):</p>
                {masalah.map((m) => <button key={m.text} className="block w-full py-1 text-left underline" onClick={() => keSana(m.id)}>{m.text}</button>)}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" onClick={() => setLines([...lines, { key: `m-${Date.now()}`, name: "", qty: null, unit: null, productId: "", match: { suggestions: [], status: "MANUAL" } }])}>+ Baris</button>
              <button className="btn-ink" disabled={msg === "Memproses…"} onClick={periksa}>{msg === "Memproses…" ? "Menyimpan…" : "Simpan order"}</button>
            </div>
          </>}
        </section>
      )}

      {lists && tab === "cek" && !toko && <>
        <FilterSearch className="w-full" value={cari} onChange={setCari} placeholder="🔍 Ketik nama toko…" />
        <AreaFilter id="area-cek" customers={lists.customers} value={area} onChange={setArea} />
        {cocok.length === 0 && <Kosong icon={kata.length ? "🔍" : "🏪"} judul={kata.length ? "Toko tidak ditemukan" : "Cari toko"} teks={kata.length ? "Coba kata lain atau pilih area Semua." : "Ketik nama toko untuk melihat daftar order dan realisasinya."} />}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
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
        {hasil ? <OrderList items={items} data={{ ...hasil, products: lists.products, customers: lists.customers }} send={(url, body) => run(async () => { await api(url, body);
          const baru = (body as { customerId?: string }).customerId;
          if (baru && baru !== toko) {
            setLists((l: any) => ({ ...l, orderToko: [...new Set([...l.orderToko, baru])] }));
            setHasil(null); setToko(baru);
          } else await find(toko); }, ({ delete: "Order dihapus.", cancel: "Order dibatalkan." } as Record<string, string>)[(body as { action: string }).action] ?? "Perubahan disimpan.")} /> : <p className="text-sm text-slate-400">Memuat order…</p>}
      </>}
      {lists && tab === "ringkasan" && <Ringkasan lists={lists} versi={sync} onBuka={setTab} />}
      {!lists && <div className="h-48 animate-pulse rounded-[1.6rem] border border-white/10 bg-white/[0.04]" />}
      {lists && tab === "revisi" && <Revisi lists={lists} versi={sync} onPesan={(text, gagal) => setToast({ text, gagal })} />}
      {lists && tab === "harian" && <Harian lists={lists} versi={sync} awal={today()} onPesan={(text, gagal) => setToast({ text, gagal })} />}
      {lists && tab === "pending" && <Pending lists={lists} versi={sync} />}
      {toast && createPortal(
        <div role="status" className={`fixed inset-x-4 bottom-28 sm:bottom-6 z-[100] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-xl ${toast.gagal ? "bg-rose-600" : "bg-emerald-600"}`}>
          <span>{toast.gagal ? "✕" : "✓"} {toast.text}</span>
          <button aria-label="Tutup" onClick={() => setToast(null)}>×</button>
        </div>,
        document.body,
      )}
    </div>
  );
}
