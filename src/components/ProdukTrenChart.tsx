"use client";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";
import { useECharts } from "@/hooks/useECharts";
import { useTheme } from "@/app/providers";
import { rp, rpShort } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

export interface ProdukTrenConfig {
  labels: string[];              // 12 nama bulan singkat (Jan … Des), atau tanggal per hari bila `harian`
  values: (number | null)[];     // null = tab bulan itu belum ada → garis putus
  metric: "penjualan" | "qty";
  /** true = satu titik per hari pada rentang tanggal terpilih (hari tanpa transaksi = 0) */
  harian?: boolean;
  /** diisi saat user memilih produk: tampilkan Penjualan (garis) dan Qty (batang, sumbu kanan) bersamaan */
  dual?: { penjualan: (number | null)[]; qty: (number | null)[] };
}

function optionDual(cfg: ProdukTrenConfig & { dual: NonNullable<ProdukTrenConfig["dual"]> }, isDark: boolean, full: boolean): EChartsOption {
  const uang = full ? rp : rpShort;
  const txt = isDark ? "#cbd5e1" : "#334155";
  const grid = isDark ? "rgba(148,163,184,0.12)" : "rgba(15,23,42,0.08)";
  const strong = isDark ? "#e2e8f0" : "#0f172a";
  const num = (v: unknown) => (v == null || v === "-" ? "belum ada data" : Number(v).toLocaleString("id-ID"));
  return {
    textStyle: { fontFamily: "SF Pro Display, Segoe UI, sans-serif" },
    legend: { top: 0, textStyle: { color: txt, fontSize: 17 }, data: ["Penjualan", "Qty"] },
    tooltip: {
      trigger: "axis",
      backgroundColor: isDark ? "rgba(28,29,33,0.96)" : "#ffffff",
      borderColor: isDark ? "rgba(148,163,184,0.2)" : "rgba(15,23,42,0.15)",
      textStyle: { color: strong, fontSize: 17 },
      valueFormatter: (v) => (v == null || v === "-" ? "belum ada data" : num(v)),
      formatter: (params) => {
        const arr = (Array.isArray(params) ? params : [params]) as unknown as { axisValueLabel: string; seriesName: string; value: unknown }[];
        const head = arr[0]?.axisValueLabel ?? "";
        const rows = arr.map((p) => `${p.seriesName}: <b>${p.value == null || p.value === "-" ? "belum ada data" : p.seriesName === "Penjualan" ? rp(Number(p.value)) : num(p.value)}</b>`);
        return [`<b>${head}</b>`, ...rows].join("<br/>");
      },
    },
    grid: { left: 8, right: 8, top: 72, bottom: 8, containLabel: true },
    xAxis: {
      type: "category", data: cfg.labels, boundaryGap: true,
      axisLine: { lineStyle: { color: grid } }, axisTick: { show: false },
      axisLabel: { color: txt, fontSize: 17 },
    },
    yAxis: [
      {
        type: "value", position: "left", splitLine: { lineStyle: { color: grid } },
        axisLabel: { color: txt, fontSize: 17, formatter: (v: number) => rpShort(v).replace("Rp", "") },
      },
      {
        type: "value", position: "right", splitLine: { show: false },
        axisLabel: { color: isDark ? "#b4d321" : "#475569", fontSize: 17, formatter: (v: number) => v.toLocaleString("id-ID") },
      },
    ],
    series: [
      {
        name: "Qty", type: "bar", yAxisIndex: 1, data: cfg.dual.qty, barMaxWidth: 38,
        itemStyle: { color: isDark ? "rgba(220,245,95,0.35)" : "rgba(29,78,216,0.2)", borderRadius: [6, 6, 0, 0] },
        label: {
          show: cfg.labels.length <= 15, position: "insideBottom", color: strong, fontSize: 16, fontWeight: 600,
          formatter: (p) => (p.value == null || (cfg.harian && p.value === 0) ? "" : Number(p.value).toLocaleString("id-ID")),
        },
      },
      {
        name: "Penjualan", type: "line", yAxisIndex: 0, data: cfg.dual.penjualan, connectNulls: false, symbol: "circle", symbolSize: cfg.labels.length > 31 ? 6 : 10,
        lineStyle: { width: 2.5, color: (isDark ? "#dcf55f" : "#1d4ed8") },
        itemStyle: { color: isDark ? "#dcf55f" : "#1d4ed8", borderColor: (isDark ? "#dcf55f" : "#1d4ed8"), borderWidth: 2 },
        label: { show: cfg.labels.length <= 15, position: "top", color: strong, fontSize: 17, fontWeight: 600, formatter: (p) => (p.value == null || (cfg.harian && p.value === 0) ? "" : uang(Number(p.value))) },
      },
    ],
    animationDuration: 800, animationDurationUpdate: 600, animationEasingUpdate: "cubicOut",
  };
}

function option(cfg: ProdukTrenConfig, isDark: boolean, full: boolean): EChartsOption {
  if (cfg.dual) return optionDual({ ...cfg, dual: cfg.dual }, isDark, full);
  const uang = full ? rp : rpShort;
  const txt = isDark ? "#cbd5e1" : "#334155";
  const grid = isDark ? "rgba(148,163,184,0.12)" : "rgba(15,23,42,0.08)";
  const strong = isDark ? "#f1f5f9" : "#0f172a";
  const fmt = (v: number) => (cfg.metric === "penjualan" ? uang(v) : v.toLocaleString("id-ID"));
  return {
    textStyle: { fontFamily: "SF Pro Display, Segoe UI, sans-serif" },
    tooltip: {
      trigger: "axis",
      valueFormatter: (v) => (v == null || v === "-" ? "belum ada data" : fmt(Number(v))),
      backgroundColor: isDark ? "rgba(28,29,33,0.96)" : "#ffffff",
      borderColor: isDark ? "rgba(148,163,184,0.2)" : "rgba(15,23,42,0.15)",
      textStyle: { color: isDark ? "#e2e8f0" : "#0f172a", fontSize: 17 },
    },
    grid: { left: 8, right: 36, top: 52, bottom: 8, containLabel: true },
    xAxis: {
      type: "category", data: cfg.labels, boundaryGap: false,
      axisLine: { lineStyle: { color: grid } }, axisTick: { show: false },
      axisLabel: { color: txt, fontSize: 17 },
    },
    yAxis: {
      type: "value", splitLine: { lineStyle: { color: grid } },
      axisLabel: { color: txt, fontSize: 17, formatter: (v: number) => (cfg.metric === "penjualan" ? rpShort(v).replace("Rp", "") : v.toLocaleString("id-ID")) },
    },
    series: [{
      type: "line", data: cfg.values, connectNulls: false, symbol: "circle", symbolSize: cfg.labels.length > 31 ? 6 : 10,
      lineStyle: { width: 2.5, color: (isDark ? "#dcf55f" : "#1d4ed8") },
      itemStyle: { color: isDark ? "#dcf55f" : "#1d4ed8", borderColor: (isDark ? "#dcf55f" : "#1d4ed8"), borderWidth: 2 },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: isDark ? "rgba(220,245,95,0.25)" : "rgba(29,78,216,0.16)" }, { offset: 1, color: "rgba(21,22,26,0.0)" },
        ]),
      },
      label: { show: cfg.labels.length <= 15, position: "top", color: strong, fontSize: 17, fontWeight: 600, formatter: (p) => (p.value == null || (cfg.harian && p.value === 0) ? "" : fmt(Number(p.value))) },
    }],
    animationDuration: 800, animationDurationUpdate: 600, animationEasingUpdate: "cubicOut",
  };
}

export default function ProdukTrenChart({ config }: { config: ProdukTrenConfig }) {
  const { isDark } = useTheme();
  // Lebar kontainer → label titik ditulis lengkap (Rp91.612.345) bila cukup lebar, ringkas bila sempit
  const wrap = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const full = w >= 1450;
  const ref = useECharts(option(config, isDark, full), [config, isDark, full]);
  return (
    <div ref={wrap} className="w-full" style={{ height: "clamp(22rem, 42vh, 38rem)" }}>
      <div ref={ref} className="h-full w-full" />
    </div>
  );
}
