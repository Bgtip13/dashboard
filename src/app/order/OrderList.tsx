"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useState } from "react";
import { UNIT_LIST } from "@/lib/order/engine";
import { FilterSelect } from "@/components/FilterBar";
import { Pick } from "./Pick";

export const STATUS: Record<string, [string, string]> = {
  WAITING: ["Menunggu", "bg-amber-500/20"], PARTIAL: ["Sebagian", "bg-sky-500/20"], FULFILLED: ["Terpenuhi", "bg-emerald-500/20"],
  CANCELLED: ["Batal", "bg-slate-500/20"], UNIT_REVIEW: ["Cek satuan", "bg-rose-500/20"], PRODUCT_REVIEW: ["Cek produk", "bg-rose-500/20"], CUSTOMER_REVIEW: ["Cek toko", "bg-rose-500/20"],
};
const field = "h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-sm outline-none focus:border-indigo-400/60 [&>option]:bg-slate-900";
const btn = "btn-ghost rounded-full px-3 py-1.5 text-sm";
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export function OrderList({ items, data, send }: { items: any[]; data: any; send: (url: string, body: unknown) => void }) {
  const [draft, setDraft] = useState<any>(null);
  const [page, setPage] = useState(0);
  const [urut, setUrut] = useState("baru");
  const total = (g: any[], k: string) => g.reduce((n, i) => n + (i[k] ?? 0), 0);
  const groups = [...new Set(items.map((i) => i.o.id))].map((id) => items.filter((i) => i.o.id === id)).sort((a, b) => urut === "toko" ? a[0].toko.localeCompare(b[0].toko) : urut === "lost" ? total(b, "lost") - total(a, "lost") : urut === "lama" ? a[0].o.order_date.localeCompare(b[0].o.order_date) : b[0].o.order_date.localeCompare(a[0].o.order_date));
  const pages = Math.max(1, Math.ceil(groups.length / 10)), now = Math.min(page, pages - 1);
  const edit = (n: number, patch: object) => setDraft({ ...draft, items: draft.items.map((x: any, i: number) => (i === n ? { ...x, ...patch } : x)) });
  const open = (o: any) => setDraft({ orderId: o.id, orderDate: o.order_date, notes: o.notes ?? "", items: data.rawItems.filter((r: any) => r.order_id === o.id).map((r: any) => ({ id: r.id, productId: r.product_id, qty: Number(r.ordered_qty), unit: r.original_unit })) });

  if (!groups.length) return <p className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-6 text-center text-sm text-slate-400">Tidak ada order yang cocok.</p>;
  return (
    <div className="space-y-4">
      <FilterSelect value={urut} onChange={(v) => { setUrut(v); setPage(0); }} title="Urutkan">
        <option value="baru">Tanggal terbaru</option><option value="lama">Tanggal terlama</option><option value="toko">Nama toko A–Z</option><option value="lost">Lost Sales tertinggi</option>
      </FilterSelect>
      <div className="grid gap-4 xl:grid-cols-2">
      {groups.slice(now * 10, now * 10 + 10).map((g) => {
        const o = g[0].o;
        return (
          <article key={o.id} className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] space-y-3 p-5">
            <div><p className="font-medium">{g[0].toko}</p><p className="text-xs text-slate-400">{o.order_number} · {o.order_date}{o.notes ? ` · ${o.notes}` : ""}</p></div>
            {draft?.orderId === o.id ? (
              <div className="space-y-2">
                <input type="date" className={field} value={draft.orderDate} onChange={(e) => setDraft({ ...draft, orderDate: e.target.value })} />{" "}
                <input className={field} placeholder="Catatan" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
                {draft.items.map((l: any, n: number) => (
                  <div key={l.id ?? n} className="flex flex-wrap gap-2">
                    <Pick options={data.products} value={l.productId} placeholder="Ketik nama produk" onPick={(productId) => edit(n, { productId })} />
                    <input type="number" min="0" className={`${field} w-20`} value={l.qty || ""} onChange={(e) => edit(n, { qty: Number(e.target.value) })} />
                    <select className={field} value={l.unit ?? ""} onChange={(e) => edit(n, { unit: e.target.value || null })}><option value="">satuan?</option>{UNIT_LIST.map((u) => <option key={u}>{u}</option>)}</select>
                    <button className={btn} onClick={() => setDraft({ ...draft, items: draft.items.filter((_: any, i: number) => i !== n) })}>Hapus item</button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <button className={btn} onClick={() => setDraft({ ...draft, items: [...draft.items, { productId: "", qty: 0, unit: null }] })}>+ Tambah item</button>
                  <button className="btn-ink rounded-full px-4 py-1.5 text-sm" onClick={() => { send("edit", { action: "update", ...draft }); setDraft(null); }}>Simpan</button>
                  <button className={btn} onClick={() => setDraft(null)}>Tutup</button>
                </div>
              </div>
            ) : (
              <>
                {g.map((i) => (
                  <div key={i.id} className="border-t border-white/10 pt-2 text-sm">
                    <div className="flex justify-between gap-2"><span>{i.produk}</span><span className={`h-fit whitespace-nowrap rounded-full px-2 text-xs ${STATUS[i.status]?.[1]}`}>{STATUS[i.status]?.[0] ?? i.status}</span></div>
                    <p className="text-xs text-slate-400">Order {i.qty} {i.unit ?? ""} · Terkirim {i.fulfilled} · Sisa {i.pending} · {i.price == null ? "harga belum ada" : rp(i.price)}{i.lost ? ` · potensi ${rp(i.lost)}` : ""}</p>
                    {i.reason && <p className="mt-1 text-xs text-amber-600">⚠ {i.reason}</p>}
                    {data.allocations.some((a: any) => a.itemId === i.id) && <p className="text-xs text-slate-400">Realisasi: {data.allocations.filter((a: any) => a.itemId === i.id).map((a: any) => `${a.date} (${a.qty})`).join(", ")}</p>}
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
      <div className="flex items-center justify-center gap-3 text-sm">
        <button className={btn} disabled={now === 0} onClick={() => setPage(now - 1)}>←</button>{now + 1}/{pages} · {groups.length} order
        <button className={btn} disabled={now === pages - 1} onClick={() => setPage(now + 1)}>→</button>
      </div>
    </div>
  );
}
