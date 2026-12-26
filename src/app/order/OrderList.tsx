"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { DateInput, tgl } from "./DateInput";
import { Nominal } from "./Nilai";
import { Pick } from "./Pick";
import { ProductPicker } from "./ProductPicker";

export const STATUS: Record<string, [string, string]> = {
  WAITING: ["Belum terpenuhi", "bg-amber-500/20"], PARTIAL: ["Terpenuhi sebagian", "bg-sky-500/20"], FULFILLED: ["Terpenuhi", "bg-emerald-500/20"],
  CANCELLED: ["Batal", "bg-slate-500/20"], UNIT_REVIEW: ["Cek satuan", "bg-rose-500/20"], PRODUCT_REVIEW: ["Mix, perlu revisi", "bg-rose-500/20"], CUSTOMER_REVIEW: ["Cek toko", "bg-rose-500/20"],
};
const field = "h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-sm outline-none focus:border-indigo-400/60 [&>option]:bg-slate-900";
const btn = "btn-ghost rounded-full px-3 py-1.5 text-sm";
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export function OrderList({ items, data, send }: { items: any[]; data: any; send: (url: string, body: unknown) => void }) {
  const [draft, setDraft] = useState<any>(null);
  const [buka, setBuka] = useState("");
  const [page, setPage] = useState(0);
  const groups = [...new Set(items.map((i) => i.o.id))].map((id) => items.filter((i) => i.o.id === id)).sort((a, b) => b[0].o.order_date.localeCompare(a[0].o.order_date));
  const pages = Math.max(1, Math.ceil(groups.length / 10)), now = Math.min(page, pages - 1);
  const edit = (n: number, patch: object) => setDraft({ ...draft, items: draft.items.map((x: any, i: number) => (i === n ? { ...x, ...patch } : x)) });
  const open = (o: any) => setDraft({ pesan: o.raw_message, orderId: o.id, customerId: o.customer_id, orderDate: o.order_date, notes: o.notes ?? "", items: data.rawItems.filter((r: any) => r.order_id === o.id).map((r: any) => ({ id: r.id, raw: r.raw_product_name, mix: !r.product_id, productId: r.product_id, qty: Number(r.ordered_qty), unit: r.original_unit })) });

  if (!groups.length) return <p className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-6 text-center text-sm text-slate-400">Tidak ada order yang cocok.</p>;
  return (
    <div className="space-y-4">
      <div className="space-y-3">
      {groups.slice(now * 10, now * 10 + 10).map((g) => {
        const o = g[0].o;
        return (
          <article key={o.id} className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] space-y-3 p-5">
            <button className="block w-full text-left" aria-expanded={buka === o.id} onClick={() => setBuka(buka === o.id ? "" : o.id)}>
              <span className="flex justify-between gap-2"><span className="font-medium">Order {tgl(o.order_date)}</span><span>{buka === o.id ? "▴" : "▾"}</span></span>
              <span className="block text-xs text-slate-400">{o.order_number}</span>
              <span className="my-2 block h-1.5 overflow-hidden rounded-full bg-slate-500/20"><span className="block h-full bg-emerald-500" style={{ width: `${(g.filter((i) => i.status === "FULFILLED").length / g.length) * 100}%` }} /></span>
              <span className="block text-sm">{o.status === "CANCELLED" ? "Dibatalkan" : `${g.filter((i) => i.status === "FULFILLED").length} dari ${g.length} produk terpenuhi`}</span>
              <Nominal items={g} />
            </button>
            {buka !== o.id ? null : draft?.orderId === o.id ? (
              <div className="space-y-2">
                <div className="rounded-xl bg-slate-500/10 p-3"><p className="text-xs text-slate-400">Pesan WhatsApp</p><p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-sm">{draft.pesan}</p></div>
                <div><p className="mb-1 text-xs text-slate-400">Nama toko</p><Pick options={data.customers} value={draft.customerId} placeholder="Ketik nama toko" onPick={(customerId) => setDraft((d: any) => ({ ...d, customerId }))} /></div>
                <DateInput value={draft.orderDate} onChange={(orderDate) => setDraft((d: any) => ({ ...d, orderDate }))} />{" "}
                <input className={field} placeholder="Catatan" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
                {draft.items.map((l: any, n: number) => (
                  <div key={l.id ?? n} className={`flex flex-wrap gap-2 rounded-2xl border p-3 ${l.mix && !l.productId ? "border-amber-500" : "border-white/10"}`}>
                    <p className="w-full break-words font-semibold">{n + 1}. {l.raw && l.raw !== "(manual)" ? l.raw : "Baris tambahan"}{l.mix && <span className="ml-2 rounded-full bg-amber-500/20 px-2 text-xs">Mix</span>}</p>
                    {l.mix && !l.productId && <p className="w-full text-xs text-slate-400">Pilih barang bila sudah pasti, atau biarkan kosong agar tetap Mix.</p>}
                    <div className="w-full"><ProductPicker products={data.products} raw={data.rawItems.find((r: any) => r.id === l.id)?.raw_product_name ?? ""} value={l.productId} onPick={(productId) => edit(n, { productId })} /></div>
                    <input type="number" min="0" className={`${field} w-20`} value={l.qty || ""} onChange={(e) => edit(n, { qty: Number(e.target.value) })} />
                    <button className={btn} onClick={() => setDraft({ ...draft, items: draft.items.filter((_: any, i: number) => i !== n) })}>Hapus item</button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <button className={btn} onClick={() => setDraft({ ...draft, items: [...draft.items, { productId: "", qty: 0, unit: null }] })}>+ Tambah item</button>
                  <button className="btn-ink rounded-full px-4 py-1.5 text-sm" disabled={!draft.customerId || !draft.orderDate} onClick={() => { send("edit", { action: "update", ...draft }); setDraft(null); }}>Simpan</button>
                  <button className={btn} onClick={() => setDraft(null)}>Tutup</button>
                </div>
              </div>
            ) : (
              <>
                {g.map((i) => (
                  <div key={i.id} className="border-t border-white/10 pt-3 text-sm">
                    <div className="flex justify-between gap-2"><span className="flex items-center gap-2"><BrandLogo brand={data.products.find((p: any) => p.id === i.productId)?.brand ?? ""} size={24} />{i.produk}</span><span className={`h-fit whitespace-nowrap rounded-full px-2 text-xs ${STATUS[i.status]?.[1]}`}>{STATUS[i.status]?.[0] ?? i.status}</span></div>
                    <div className="my-2 grid grid-cols-3 gap-2 text-center">{([["Order", i.qty], ["Terkirim", i.fulfilled], ["Sisa", i.pending]] as const).map(([k, v]) => <div key={k} className="rounded-xl bg-slate-500/10 py-1"><p className="text-[11px] text-slate-400">{k}</p><p className="font-semibold tabular-nums">{v}</p></div>)}</div>
                    <p className="text-xs text-slate-400">{i.price == null ? "Harga belum ada" : `Harga ${rp(i.price)}${i.estimasi ? " (estimasi)" : ""}`}{i.price != null && i.pending > 0 ? ` · belum terpenuhi ${rp(i.price * i.pending)}` : ""}</p>
                    {i.qtyAwal != null && <p className="mb-1 text-xs text-sky-600">Qty order disesuaikan dengan penjualan (input awal {i.qtyAwal}).</p>}
                    {i.reason && <p className="mt-1 text-xs text-amber-600">⚠ {i.reason}</p>}
                    {data.allocations.some((a: any) => a.itemId === i.id) && <p className="text-xs text-slate-400">Realisasi: {data.allocations.filter((a: any) => a.itemId === i.id).map((a: any) => `${tgl(a.date)} (${a.qty})`).join(", ")}</p>}
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <button className={btn} onClick={() => open(o)}>Edit</button>
                  {o.status !== "CANCELLED" && <button className={btn} onClick={() => { const reason = window.prompt("Alasan membatalkan order ini?"); if (reason) send("master", { action: "cancel", orderId: o.id, reason }); }}>Batalkan</button>}
                  <button className={`${btn} text-rose-500`} onClick={() => { if (window.confirm(`Hapus permanen ${o.order_number}?`)) send("edit", { action: "delete", orderId: o.id }); }}>Hapus</button>
                </div>
              </>
            )}
          </article>
        );
      })}
      </div>
      {pages > 1 && <div className="flex items-center justify-center gap-3 text-sm">
        <button className={btn} disabled={now === 0} onClick={() => setPage(now - 1)}>←</button>{now + 1}/{pages} · {groups.length} order
        <button className={btn} disabled={now === pages - 1} onClick={() => setPage(now + 1)}>→</button>
      </div>}
    </div>
  );
}
