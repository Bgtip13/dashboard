"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- data API order */
import { useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { DateInput, tgl } from "./DateInput";
import { Nominal } from "./Nilai";
import { Ikon } from "./Ikon";
import { Alasan } from "./Alasan";
import { barisBaru, kurangBaris, LineEditor } from "./LineEditor";
import { Pick } from "./Pick";

export const STATUS: Record<string, [string, string]> = {
  WAITING: ["Belum terpenuhi", "bg-amber-500/20"], PARTIAL: ["Terpenuhi sebagian", "bg-sky-500/20"], FULFILLED: ["Terpenuhi", "bg-emerald-500/20"],
  CANCELLED: ["Batal", "bg-slate-500/20"], UNIT_REVIEW: ["Cek satuan", "bg-rose-500/20"], PRODUCT_REVIEW: ["Mix, perlu revisi", "bg-rose-500/20"], CUSTOMER_REVIEW: ["Cek toko", "bg-rose-500/20"],
};
const field = "h-11 rounded-xl border border-white/10 bg-white/5 px-3 text-sm outline-none focus:border-indigo-400/60 [&>option]:bg-slate-900";
const btn = "btn-ghost rounded-full px-3 py-1.5 text-sm";
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export function OrderList({ items, data, send, onMuat }: { items: any[]; data: any; send: (url: string, body: unknown) => void; onMuat: () => void }) {
  const [draft, setDraft] = useState<any>(null);
  const [buka, setBuka] = useState("");
  const [page, setPage] = useState(0);
  const namaProduk = (id: string) => data.products.find((p: any) => p.id === id)?.name ?? "";
  const groups = [...new Set(items.map((i) => i.o.id))].map((id) => items.filter((i) => i.o.id === id)).sort((a, b) => b[0].o.order_date.localeCompare(a[0].o.order_date));
  const pages = Math.max(1, Math.ceil(groups.length / 10)), now = Math.min(page, pages - 1);
  const edit = (n: number, patch: object) => setDraft({ ...draft, items: draft.items.map((x: any, i: number) => (i === n ? { ...x, ...patch } : x)) });
  const open = (o: any) => setDraft({ pesan: o.raw_message, orderId: o.id, customerId: o.customer_id, orderDate: o.order_date, notes: o.notes ?? "", items: data.rawItems.filter((r: any) => r.order_id === o.id).map((r: any) => barisBaru({ key: r.id, id: r.id, raw: r.raw_product_name, label: r.raw_product_name, mix: !r.product_id, productId: r.product_id ?? "", qty: Number(r.ordered_qty), unit: r.original_unit })).sort((a: any, b: any) => namaProduk(a.productId).localeCompare(namaProduk(b.productId))) });

  if (!groups.length) return <p className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] p-6 text-center text-sm text-slate-400">Tidak ada order yang cocok.</p>;
  return (
    <div className="space-y-4">
      <div className="order-grid">
      {groups.slice(now * 10, now * 10 + 10).map((g) => {
        const o = g[0].o;
        return (
          <article key={o.id} className="rounded-[1.6rem] border border-white/10 bg-white/[0.04] space-y-3 p-5">
            <button className="block w-full text-left" aria-expanded={buka === o.id} onClick={() => setBuka(buka === o.id ? "" : o.id)}>
              <span className="flex justify-between gap-2"><span className="font-medium">Order #{data.orders.filter((x: any) => x.customer_id === o.customer_id && x.order_date === o.order_date && x.created_at <= o.created_at).length} · {tgl(o.order_date)}</span><span>{buka === o.id ? "▴" : "▾"}</span></span>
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
                <LineEditor idPrefix="edit" products={data.products} lines={draft.items} setLines={(f) => setDraft((d: any) => ({ ...d, items: f(d.items) }))} />
                <div className="flex flex-wrap gap-2">
                  <button className="btn-ink rounded-full px-4 py-1.5 text-sm" disabled={!draft.customerId || !draft.orderDate || !draft.items.length || draft.items.some(kurangBaris)} onClick={() => { send("edit", { action: "update", ...draft, items: draft.items.map((l: any) => ({ id: l.id, productId: l.mix ? null : l.productId, qty: l.qty, unit: l.unit, raw: l.mix ? l.label || l.raw || "Mix" : l.raw })) }); setDraft(null); }}>Simpan</button>
                  <button className={btn} onClick={() => setDraft(null)}>Tutup</button>
                </div>
              </div>
            ) : (
              <>
                {g.some((i) => i.pending > 0 && !i.catatan && i.status !== "CANCELLED") && <Alasan ids={g.filter((i) => i.pending > 0 && !i.catatan && i.status !== "CANCELLED").map((i) => i.id)} label="✎ Isi alasan untuk semua yang belum" onSimpan={onMuat} />}
                {[...g].sort((a, b) => a.produk.localeCompare(b.produk)).map((i) => (
                  <div key={i.id} className="border-t border-white/10 pt-3 text-sm">
                    <div className="flex justify-between gap-2"><span className="flex items-center gap-2"><BrandLogo brand={data.products.find((p: any) => p.id === i.productId)?.brand ?? ""} size={24} />{i.produk}</span><span className={`h-fit whitespace-nowrap rounded-full px-2 text-xs ${STATUS[i.status]?.[1]}`}>{STATUS[i.status]?.[0] ?? i.status}</span></div>
                    <div className="my-2 grid grid-cols-3 gap-2 text-center">{([["Order", i.qty], ["Terkirim", i.fulfilled], ["Sisa", i.pending]] as const).map(([k, v]) => <div key={k} className="rounded-xl bg-slate-500/10 py-1"><p className="text-[11px] text-slate-400">{k}</p><p className="font-semibold tabular-nums">{v}</p></div>)}</div>
                    <p className="text-xs text-slate-400">{i.price == null ? "Harga belum ada" : `Harga ${rp(i.price)}${i.estimasi ? " (estimasi)" : ""}`}{i.price != null && i.pending > 0 ? ` · belum terpenuhi ${rp(i.price * i.pending)}` : ""}</p>
                    {(i.grupOrder !== i.qty || i.lebih > 0) && <p className="mb-1 text-xs text-sky-600">Gabungan tanggal ini: order {i.grupOrder}, realisasi {i.grupRealisasi}{i.lebih > 0 ? `, di luar order ${i.lebih}` : ""}.</p>}
                    {i.label === "Otomatis dari penjualan" && <p className="mb-1 text-xs text-sky-600">＋ Ditambahkan otomatis dari penjualan.</p>}
                    {i.qtyAwal != null && <p className="mb-1 text-xs text-sky-600">Qty order disesuaikan dengan penjualan (input awal {i.qtyAwal}).</p>}
                    {(i.pending > 0 || i.catatan) && i.status !== "CANCELLED" && <Alasan key={`${i.id}-${i.catatan}`} ids={[i.id]} awal={i.catatan} />}
                    {i.reason && <p className="mt-1 text-xs text-amber-600">⚠ {i.reason}</p>}
                    {data.allocations.some((a: any) => a.itemId === i.id) && <p className="text-xs text-slate-400">Realisasi: {data.allocations.filter((a: any) => a.itemId === i.id).map((a: any) => `${tgl(a.date)} (${a.qty})`).join(", ")}</p>}
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <Ikon nama="edit" label="Edit order" onClick={() => open(o)} />
                  {o.status !== "CANCELLED" && <Ikon nama="batal" label="Batalkan order" onClick={() => { const reason = window.prompt("Alasan membatalkan order ini?"); if (reason) send("master", { action: "cancel", orderId: o.id, reason }); }} />}
                  <Ikon nama="hapus" label="Hapus order" bahaya onClick={() => { if (window.confirm(`Hapus permanen ${o.order_number}?`)) send("edit", { action: "delete", orderId: o.id }); }} />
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
