"use client";
import { useQuery } from "@tanstack/react-query";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchMonthly } from "@/lib/api";
import { getBadge } from "@/lib/badge";
import { hariEfektif, rp } from "@/lib/utils";

import PageHeader from "@/components/PageHeader";
import CetakButton from "@/components/CetakButton";
import CetakMeta from "@/components/CetakMeta";
import CountUp from "@/components/CountUp";
import { Bar, Detail, Facts } from "@/features/monthly/Executive";

const AREAS = ["GLOBAL", "SOLO", "DIY", "SEMARANG", "TAB"] as const;

function BulananPageContent() {
  const sp = useSearchParams();
  const { data, isLoading } = useQuery({ queryKey: ["monthly"], queryFn: fetchMonthly });
  const [area, setArea] = useState<(typeof AREAS)[number]>(() => {
    const raw = (sp.get("area") ?? "").toUpperCase();
    return (AREAS as readonly string[]).includes(raw) ? (raw as (typeof AREAS)[number]) : "GLOBAL";
  });

  // GLOBAL = jumlah 4 area (baris GLOBAL tidak ikut dihitung); filter lain = area tsb saja
  const rows = useMemo(
    () => (data?.rows ?? []).filter((r) => (area === "GLOBAL" ? r.area !== "GLOBAL" : r.area === area)),
    [data, area]
  );

  const trip = useMemo(() => ({
    jalan: rows.reduce((s, r) => s + r.trip, 0),
    total: rows.reduce((s, r) => s + r.tripKuota, 0),
  }), [rows]);
  const kon = useMemo(() => ({
    potensi: rows.reduce((s, r) => s + r.potensi, 0),
    aktif: rows.reduce((s, r) => s + r.taTotal, 0),
    noo: rows.reduce((s, r) => s + r.noo, 0),
    reaktif: rows.reduce((s, r) => s + r.reaktif, 0),
  }), [rows]);

  const { tgt, act } = useMemo(() => ({
    tgt: rows.reduce((s, r) => s + r.target, 0),
    act: rows.reduce((s, r) => s + r.aktual, 0),
  }), [rows]);

  const pcp = tgt ? (act / tgt) * 100 : 0;
  const kejar = Math.max(tgt - act, 0);
  const badge = getBadge(pcp);
  const he = hariEfektif();
  const isTab = area === "TAB";
  // Ritme mengejar target mengikuti sisa kuota trip, bukan sisa hari kalender.
  const tripSisa = Math.max(trip.total - trip.jalan, 0);
  const ritmePerTrip = tripSisa > 0 ? kejar / tripSisa : 0;

  const areaRows = useMemo(() => {
    const source = (data?.rows ?? []).filter((r) => r.area !== "GLOBAL");
    return Array.from(new Set(source.map((r) => r.area))).map((areaName) => {
      const group = source.filter((r) => r.area === areaName);
      const first = group[0];
      return {
        ...first,
        target: group.reduce((sum, r) => sum + r.target, 0),
        aktual: group.reduce((sum, r) => sum + r.aktual, 0),
        trip: group.reduce((sum, r) => sum + r.trip, 0),
        tripKuota: group.reduce((sum, r) => sum + r.tripKuota, 0),
        potensi: group.reduce((sum, r) => sum + r.potensi, 0),
        taTotal: group.reduce((sum, r) => sum + r.taTotal, 0),
        noo: group.reduce((sum, r) => sum + r.noo, 0),
        reaktif: group.reduce((sum, r) => sum + r.reaktif, 0),
      };
    });
  }, [data]);
  const metrics = [
    { key: "Penjualan", value: pcp, display: `${pcp.toFixed(1)}%`, note: `${rp(act)} dari ${rp(tgt)}`, tone: "lime", detail: `Sisa ${rp(kejar)} untuk mencapai target`, actual: act, target: tgt },
    { key: "Trip", value: trip.total ? trip.jalan / trip.total * 100 : 0, display: isTab ? "∞" : `${trip.jalan}/${trip.total}`, note: isTab ? "Cabang & self-pickup" : `${Math.max(trip.total-trip.jalan,0)} trip tersisa`, tone: "blue", detail: `${trip.jalan} trip berjalan dari ${trip.total}`, actual: trip.jalan, target: trip.total },
    { key: "Kontribusi", value: kon.potensi ? kon.aktif / kon.potensi * 100 : 0, display: `${(kon.potensi ? kon.aktif / kon.potensi * 100 : 0).toFixed(1)}%`, note: `${kon.aktif} toko aktif dari ${kon.potensi}`, tone: "violet", detail: `${kon.noo} NOO · ${kon.reaktif} reaktif`, actual: kon.aktif, target: kon.potensi },
    { key: "Hari Efektif", value: he.total ? he.berjalan / he.total * 100 : 0, display: `${he.berjalan}/${he.total}`, note: `${Math.max(he.total-he.berjalan,0)} hari tersisa`, tone: "amber", detail: "Hari kerja efektif, tanpa Minggu", actual: he.berjalan, target: he.total },
  ];
  const areaStats = areaRows.map((r) => ({ area: r.area, actual: r.aktual, target: r.target, pct: r.target ? r.aktual / r.target * 100 : 0 }));
  const n1 = (v: number) => `${v.toFixed(1)}%`;
  const sisaText = isTab ? "Tidak menggunakan kuota trip" : kejar <= 0 ? "Target penjualan tercapai" : tripSisa > 0 ? `${rp(ritmePerTrip)} / trip` : "Kuota trip habis";
  const [sales, tripM, konM, hari] = metrics;

  return (
    <div className="page-redesign page-monthly module-workspace print-root space-y-6 py-5 sm:py-7">
      <PageHeader crumb="Laporan / Bulanan" title="Pencapaian Bulanan"
        sub={isLoading ? "Memuat data pencapaian…" : `Diperbarui ${data?.updatedAt ? new Date(data.updatedAt).toLocaleString("id-ID") : "—"}`}>
        <div className="no-print contents"><div className="seg page-segmented">{AREAS.map((a) => <button key={a} onClick={() => setArea(a)} aria-pressed={area === a} className={`rounded-full px-4 py-2.5 ${area === a ? "is-active" : ""}`}>{a}</button>)}</div><CetakButton /></div>
      </PageHeader>
      <CetakMeta judul="Pencapaian Bulanan" filter={[["Area", area === "GLOBAL" ? "GLOBAL (semua area)" : area]]} />

      <section className="mx-hero">
        <div className="mx-main">
          <p className="mx-label">Pencapaian PCP, {area === "GLOBAL" ? "seluruh area" : area}</p>
          <div className="mx-pct"><CountUp value={pcp} format={(v) => v.toFixed(1)} /><small>%</small></div>
          <span className="chip-lime">{badge.emoji} {badge.label}</span>
          <Bar pct={pcp} label="Progres penjualan" />
          <dl className="mx-money">
            <div><dt>Aktual</dt><dd>{rp(act)}</dd></div>
            <div><dt>Target</dt><dd>{rp(tgt)}</dd></div>
            <div><dt>Kekurangan</dt><dd>{rp(kejar)}</dd></div>
          </dl>
        </div>
        <aside className="mx-side">
          <div><p className="mx-label">Kebutuhan per sisa trip</p><p className="mx-pace">{sisaText}</p>
            <p className="mx-label">{isTab ? "Area TAB memakai mekanisme cabang & self-pickup." : "Sisa target dibagi sisa kuota trip."}</p></div>
          <div><p className="mx-label">Trip</p><p className="mx-side-num">{isTab ? "∞" : `${trip.jalan} / ${trip.total}`}</p><p className="mx-label">{tripM.note}</p></div>
          <div><p className="mx-label">Kontribusi toko</p><p className="mx-side-num">{kon.aktif} / {kon.potensi}</p><p className="mx-label">{konM.detail}</p></div>
        </aside>
      </section>

      <section className="mx-kpis" aria-label="Empat indikator utama">
        {metrics.map((m) => <article key={m.key} className="mx-card">
          <h3>{m.key}</h3>
          <p className="mx-kpi-num">{m.display}</p>
          <p className="mx-kpi-pct">{m.display.endsWith("%") ? "dari target" : m.key === "Hari Efektif" ? `${n1(m.value)} berjalan` : `${n1(m.value)} dari kuota`}</p>
          <Bar pct={m.value} label={m.key} />
          <p className="mx-note">{m.note}</p>
          <p className="mx-label">{m.detail}</p>
        </article>)}
      </section>

      <section className={`mx-card ${area === "GLOBAL" ? "" : "no-print"}`}>
        <h2>Performa area</h2>
        {areaStats.map((a) => <div key={a.area} className={`mx-area ${area === a.area ? "is-selected" : ""}`}>
          <b>{a.area}</b>
          <Bar pct={a.pct} label={`PCP ${a.area}`} />
          <strong>{n1(a.pct)}</strong>
          <p>{rp(a.actual)} <span>dari {rp(a.target)}</span></p>
        </div>)}
      </section>

      <section className={`mx-details ${area === "GLOBAL" ? "" : "mx-satu-area"}`}>
        <Detail title="Detail penjualan">
          <Facts items={[["PCP", sales.display], ["Aktual", rp(act)], ["Target", rp(tgt)], ["Kekurangan", rp(kejar)], ["Status", `${badge.emoji} ${badge.label}`]]} />
        </Detail>
        <Detail title="Detail trip">
          <Facts items={[["Trip berjalan", String(trip.jalan)], ["Kuota trip", isTab ? "∞" : String(trip.total)], ["Sisa kuota", isTab ? "∞" : String(tripSisa)], ["Pemakaian kuota", n1(tripM.value)], ["Kebutuhan per trip", sisaText], ["Hari efektif", `${hari.display} (${hari.note})`]]} />
        </Detail>
        <Detail title="Detail kontribusi toko">
          <Facts items={[["Kontribusi", konM.display], ["Toko aktif", String(kon.aktif)], ["Potensi toko", String(kon.potensi)], ["NOO", String(kon.noo)], ["Toko reaktif", String(kon.reaktif)]]} />
        </Detail>
        <Detail title="Detail perbandingan seluruh area">
          <div className="monthly-indicator-table-wrap"><table className="monthly-indicator-table"><thead><tr><th>Area</th><th>Penjualan</th><th>Trip</th><th>Kontribusi</th><th>Hari efektif</th></tr></thead><tbody>{areaRows.map((r) => {
            const s = r.target ? r.aktual / r.target * 100 : 0;
            const t = r.tripKuota ? r.trip / r.tripKuota * 100 : 0;
            const c = r.potensi ? r.taTotal / r.potensi * 100 : 0;
            const tab = r.area === "TAB";
            return <tr key={r.area}><td>{r.area}</td><td><strong>{n1(s)}</strong><small>{rp(r.aktual)} / {rp(r.target)}</small></td><td><strong>{tab ? "∞" : `${r.trip}/${r.tripKuota}`}</strong><small>{tab ? "Cabang & self-pickup" : `${n1(t)} kuota trip`}</small></td><td><strong>{n1(c)}</strong><small>{r.taTotal} aktif / {r.potensi} potensi</small></td><td><strong>{he.berjalan}/{he.total}</strong><small>{r.noo} NOO · {r.reaktif} reaktif</small></td></tr>;
          })}</tbody></table></div>
        </Detail>
      </section>
    </div>
  );
}

/** key = query string, supaya perintah asisten berikutnya langsung menerapkan filter baru */
function BulananPageWithParams() {
  const sp = useSearchParams();
  return <BulananPageContent key={sp.toString()} />;
}

export default function BulananPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-sm text-slate-500">Memuat…</div>}>
      <BulananPageWithParams />
    </Suspense>
  );
}
