"use client";
import { useEffect, useState } from "react";
import type { EChartsOption } from "echarts";
import { useECharts } from "@/hooks/useECharts";
import { useTheme } from "@/app/providers";
import { rp, rpShort } from "@/lib/utils";
import type { DailyPayload } from "@/lib/types";

/** Pembagian minggu yang sama untuk semua area:
 *  Peak1 = Senin–Rabu, Peak2 = Kamis–Sabtu (Minggu tidak dihitung). */
export const PEAKS = {
  Peak1: ["SENIN", "SELASA", "RABU"],
  Peak2: ["KAMIS", "JUMAT", "SABTU"],
} as const;
export const PEAK_LABELS = ["Peak1", "Peak2"] as const;
/** Area yang punya data harian (TAB tidak) */
export const VEL_AREAS = ["SOLO", "DIY", "SEMARANG"] as const;
const P1 = PEAKS.Peak1 as readonly string[];
const P2 = PEAKS.Peak2 as readonly string[];
/** warna1 (Peak1, lebih gelap) & warna2 (Peak2, lebih terang) per area */
const TONE: Record<string, [string, string]> = {
  SOLO: ["#1d4ed8", "#60a5fa"],
  DIY: ["#0f766e", "#2dd4bf"],
  SEMARANG: ["#6d28d9", "#a78bfa"],
};

const CAL_NAMES = ["MINGGU", "SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU"];

/** Nama hari tiap tanggal (index 0 = tgl 1). Pakai nama hari dari sheet;
 *  kalau kosong, hitung dari kalender bulan berjalan. */
function dayNamesOf(sheet: string[], now = new Date()): string[] {
  const y = now.getFullYear(), m = now.getMonth();
  const dim = new Date(y, m + 1, 0).getDate();
  return Array.from({ length: 31 }, (_, d) =>
    sheet[d] || (d < dim ? CAL_NAMES[new Date(y, m, d + 1).getDay()] : ""));
}

/** Minggu kalender (Senin–Minggu) untuk tiap tanggal, 0-based (0 = M1).
 *  Minggu baru dimulai tiap SENIN, jadi jumlah minggu dinamis (4–6) sesuai kalender.
 *  Contoh tgl 1 = Selasa → M1 = tgl 1–6, M2 = tgl 7–13, dst.
 *  Kalau bulan diawali hari Minggu saja, hari itu ikut M1 bersama minggu berikutnya
 *  (supaya M1 tidak kosong). Tanggal di luar bulan = -1. */
export function calendarWeeks(names: string[]): number[] {
  let w = 0, hasWorkday = false;
  return names.map((n) => {
    if (!n) return -1;
    if (n === "SENIN" && hasWorkday) { w++; hasWorkday = false; }
    if (n !== "MINGGU") hasWorkday = true;
    return w;
  });
}

export interface WeekInfo { label: string; from: number; to: number; }

/** Daftar minggu bulan berjalan (M1..Mn) beserta rentang tanggalnya.
 *  Nama hari diambil dari sheet harian area mana pun yang terisi, fallback ke kalender. */
export function monthWeeks(daily: DailyPayload | undefined, now = new Date()): WeekInfo[] {
  const sheet = Object.values(daily?.areas ?? {}).find((a) => a.dayNames.some(Boolean))?.dayNames ?? [];
  const weeks = calendarWeeks(dayNamesOf(sheet, now));
  const out: WeekInfo[] = [];
  weeks.forEach((w, d) => {
    if (w < 0) return;
    if (!out[w]) out[w] = { label: `M${w + 1}`, from: d + 1, to: d + 1 };
    else out[w].to = d + 1;
  });
  return out;
}

/** Omset area per peak di minggu kalender ke-w (0-based).
 *  s1 = Peak1 (Senin–Rabu), s2 = Peak2 (Kamis–Sabtu). */
export function weekDaySums(daily: DailyPayload | undefined, area: string, w: number) {
  const a = daily?.areas[area];
  let s1 = 0, s2 = 0;
  if (a) {
    const names = dayNamesOf(a.dayNames);
    const weeks = calendarWeeks(names);
    for (let d = 0; d < 31; d++) {
      if (weeks[d] !== w) continue;
      if (P1.includes(names[d])) s1 += a.daily[d] ?? 0;
      else if (P2.includes(names[d])) s2 += a.daily[d] ?? 0;
    }
  }
  return { s1, s2, total: s1 + s2, d1: PEAK_LABELS[0], d2: PEAK_LABELS[1] };
}

/** Skala mengikuti font-size root (rem) supaya teks chart ikut membesar di layar lebar, sama seperti teks HTML lain. */
function useRootScale() {
  const [k, setK] = useState(1);
  useEffect(() => {
    const f = () => setK((parseFloat(getComputedStyle(document.documentElement).fontSize) / 16) || 1);
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return k;
}

export default function VelocityChart({
  daily, areas, weekIdx, weekLabels, targetOf,
}: {
  daily: DailyPayload | undefined; areas: string[]; weekIdx: number[]; weekLabels: string[];
  /** target mingguan area */ targetOf: (area: string) => number;
}) {
  const { isDark } = useTheme();
  const k = useRootScale();
  const fs = (n: number) => Math.round(n * k * 10) / 10;
  const txt = isDark ? "#e2e8f0" : "#1e293b";
  const sub = isDark ? "#94a3b8" : "#475569";
  const line = isDark ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.10)";
  const cats = weekIdx.map((w) => weekLabels[w]);

  const series: NonNullable<EChartsOption["series"]> = [];
  for (const a of areas) {
    const [d1, d2] = PEAK_LABELS;
    const [c1, c2] = TONE[a];
    series.push(
      { name: `${a} · ${d1}`, type: "bar", stack: a, barMaxWidth: fs(64), itemStyle: { color: c1 }, emphasis: { focus: "series" },
        data: weekIdx.map((w) => weekDaySums(daily, a, w).s1) },
      { name: `${a} · ${d2}`, type: "bar", stack: a, barMaxWidth: fs(64), itemStyle: { color: c2, borderRadius: [6, 6, 0, 0] }, emphasis: { focus: "series" },
        label: {
          show: true, position: "top", color: txt, fontSize: fs(16), fontWeight: 700,
          formatter: (p: { dataIndex: number }) => { const t = weekDaySums(daily, a, weekIdx[p.dataIndex]).total; return t ? rpShort(t) : ""; },
        },
        data: weekIdx.map((w) => weekDaySums(daily, a, w).s2) },
    );
  }
  const option: EChartsOption = {
    textStyle: { fontFamily: "Outfit, sans-serif" },
    grid: { left: 8, right: 16, top: fs(76), bottom: 8, containLabel: true },
    legend: { top: 0, type: "scroll", textStyle: { color: txt, fontSize: fs(16) }, itemWidth: fs(18), itemHeight: fs(12), itemGap: fs(22), icon: "roundRect" },
    tooltip: {
      trigger: "axis", axisPointer: { type: "shadow" }, confine: true,
      backgroundColor: isDark ? "#1f2024" : "#ffffff", borderColor: line, padding: [fs(12), fs(16)], textStyle: { color: txt, fontSize: fs(16), lineHeight: fs(24) },
      formatter: (ps: unknown) => {
        const arr = ps as { dataIndex: number; axisValueLabel: string }[];
        const i = arr[0].dataIndex, w = weekIdx[i];
        let h = `<b>${arr[0].axisValueLabel}</b>`;
        for (const a of areas) {
          const r = weekDaySums(daily, a, w), t = targetOf(a);
          h += `<div style="margin-top:6px"><b>${a}</b> — ${rp(r.total)}${t ? ` (${((r.total / t) * 100).toFixed(1)}% dari ${rp(t)})` : ""}`
            + `<br/>${r.d1} (Sen–Rab): ${rp(r.s1)} · ${r.d2} (Kam–Sab): ${rp(r.s2)}</div>`;
        }
        return h;
      },
    },
    xAxis: { type: "category", data: cats, axisLabel: { color: txt, fontSize: fs(18), fontWeight: 700, margin: fs(14) }, axisLine: { lineStyle: { color: line } }, axisTick: { show: false } },
    yAxis: { type: "value", axisLabel: { color: sub, fontSize: fs(15), margin: fs(12), formatter: (v: number) => rpShort(v) }, splitLine: { lineStyle: { color: line } } },
    series,
  };
  const ref = useECharts(option, [daily, areas.join(), weekIdx.join(), isDark, k]);
  return <div ref={ref} className="w-full print-chart" style={{ height: Math.round(520 * k) }} />;
}
