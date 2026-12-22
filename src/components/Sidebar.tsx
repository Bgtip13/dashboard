"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTheme } from "@/app/providers";
import UbahPassword from "./UbahPassword";
import { TAB_LIST } from "@/lib/tabs";
import { AuthError, fetchMe } from "@/lib/me";

/** Ikon garis (stroke) untuk tiap menu — konsisten dengan gaya Icn. */
const ICONS: Record<string, React.ReactNode> = {
  beranda: <path d="M3.5 11 12 3.8 20.5 11M5.5 9.6V20h13V9.6M10 20v-5.5h4V20" />,
  bulanan: (<><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /><circle cx="12" cy="15" r="1.2" fill="currentColor" /></>),
  mingguan: (<><path d="M4 20V11M10 20V5M16 20v-7M21 20H3" /><path d="M4 7l5-3 5 4 6-4" /></>),
  dap: (<><path d="M4 9.5 5.6 4h12.8L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20" /></>),
  produk: (<><path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></>),
  order: (<><path d="M5 4h14v17H5Z" /><path d="M9 2.5h6v3H9ZM8.5 11l2 2 4-4M8.5 17h7" /></>),
  catatan: (<><path d="M6 3.5h9l4 4V20.5H6Z" /><path d="M15 3.5v4h4M9 12h7M9 15.5h7" /></>),
  pengguna: (<><circle cx="9" cy="8.5" r="3.4" /><path d="M2.8 20c0-3.6 2.8-6 6.2-6s6.2 2.4 6.2 6" /><path d="M16.5 5.4a3.2 3.2 0 0 1 0 6M18 14.2c2.2.6 3.4 2.6 3.4 5.8" /></>),
  kunci: (<><circle cx="8" cy="15" r="4" /><path d="M10.8 12.2 20 3M16.5 6.5 19 9M13.5 9.5l2 2" /></>),
  matahari: (<><circle cx="12" cy="12" r="4" /><path d="M12 2.8V5M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5 7 7M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5" /></>),
  bulan: <path d="M20 13.6A8.1 8.1 0 0 1 10.4 4 7.6 7.6 0 1 0 20 13.6Z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  tutup: <path d="M15 5l-7 7 7 7" />,
  keluar: <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 8l-4 4 4 4M6 12h10" />,
};

function Ico({ name, className = "h-[1.35rem] w-[1.35rem]" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      {ICONS[name]}
    </svg>
  );
}

interface Item { key: string; href: string; label: string }
const GRUP = [
  { id: "dashboard", judul: "Dashboard", ikon: "beranda", isi: ["beranda"] },
  { id: "performa", judul: "Performa", ikon: "mingguan", isi: ["bulanan", "mingguan"] },
  { id: "penjualan", judul: "Penjualan", ikon: "dap", isi: ["dap", "produk"] },
  { id: "crm", judul: "CRM Orderan", ikon: "order", isi: ["order"] },
  { id: "lain", judul: "Other", ikon: "menu", isi: ["catatan", "pengguna", "kunci", "tema", "keluar"] },
];
const WARNA = [
  "border-[#f2d492] bg-[#fdf0c8] text-[#9a5b00] dark:border-[#5c4716] dark:bg-[#332a12] dark:text-[#f5cf6b]",
  "border-[#f6c4c4] bg-[#fde3e3] text-[#b42318] dark:border-[#5f2a2a] dark:bg-[#361c1c] dark:text-[#ff9d94]",
  "border-[#bfdcf5] bg-[#e0f0fd] text-[#0b5e93] dark:border-[#1f4560] dark:bg-[#132b3c] dark:text-[#8fd0ff]",
  "border-[#bce6c9] bg-[#dcf7e4] text-[#0f6b3a] dark:border-[#1f5236] dark:bg-[#122f20] dark:text-[#86e0a8]",
  "border-[#d5cbf5] bg-[#ebe6fd] text-[#4c2bb0] dark:border-[#3d3270] dark:bg-[#221d40] dark:text-[#c0b0ff]",
];
type Pop = { id: string; lebar: number; panah: number; gaya: React.CSSProperties; sisi: "bawah" | "kiri" };

type PanelState = "auto" | "open" | "closed";

const WIDE = "(min-width: 1280px)";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const { isDark, toggle } = useTheme();
  const [ubahPw, setUbahPw] = useState(false);
  const [panel, setPanel] = useState<PanelState>("auto");
  const [cari, setCari] = useState("");
  const [pop, setPop] = useState<Pop | null>(null);

  useEffect(() => {
    const tutup = () => setPop(null);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") tutup(); };
    window.addEventListener("resize", tutup);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("resize", tutup); window.removeEventListener("keydown", esc); };
  }, []);

  // lebar area konten mengikuti panel (diatur lewat CSS variabel di <html>)
  useEffect(() => {
    document.documentElement.dataset.panel = panel;
    return () => { delete document.documentElement.dataset.panel; };
  }, [panel]);

  function togglePanel() {
    const efektif = panel === "auto" ? window.matchMedia(WIDE).matches : panel === "open";
    setPanel(efektif ? "closed" : "open");
  }

  // Dicek berkala (interval bawaan 30 dtk): user yang dihapus / password-nya diganti otomatis keluar
  const { data: me, error } = useQuery({ queryKey: ["me"], retry: false, queryFn: fetchMe });

  useEffect(() => {
    if (error instanceof AuthError && error.status === 401) {
      qc.clear();
      router.replace("/login");
    }
  }, [error, qc, router]);

  async function keluar() {
    await fetch("/api/auth/logout", { method: "POST" });
    qc.clear();
    router.replace("/login");
    router.refresh();
  }

  // Hanya tab yang diizinkan untuk akun ini (tunggu data akun dulu agar tab terlarang tidak sempat berkedip)
  const items: Item[] = me
    ? [
        { key: "beranda", href: "/", label: "Beranda" },
        ...TAB_LIST.filter((t) => me.user.tabs.includes(t.key)),
        ...(me.user.role === "admin" ? [{ key: "pengguna", href: "/pengguna", label: "Pengguna" }] : []),
      ]
    : [{ key: "beranda", href: "/", label: "Beranda" }];

  const aksi: Record<string, { label: string; ikon: string; jalan: () => void }> = {
    ...(me ? { kunci: { label: "Ubah Sandi", ikon: "kunci", jalan: () => setUbahPw(true) } } : {}),
    tema: { label: isDark ? "Mode Terang" : "Mode Gelap", ikon: isDark ? "matahari" : "bulan", jalan: toggle },
    keluar: { label: "Keluar", ikon: "keluar", jalan: keluar },
  };
  const grup = GRUP.map((g) => ({ ...g, menu: g.isi.filter((k) => aksi[k] || items.some((i) => i.key === k)) })).filter((g) => g.menu.length);
  const aktifDi = (g: { menu: string[] }) => items.some((i) => g.menu.includes(i.key) && i.href === pathname);

  function bukaGrup(id: string, el: HTMLElement, sisi: Pop["sisi"]) {
    if (pop?.id === id) return setPop(null);
    const n = grup.find((g) => g.id === id)!.menu.length, kolom = Math.min(3, n);
    const r = el.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    const lebar = Math.min(vw - 16, Math.max(200, kolom * 96 + (kolom - 1) * 12 + 40));
    if (sisi === "bawah") {
      const tengah = r.left + r.width / 2, left = Math.max(8, Math.min(tengah - lebar / 2, vw - lebar - 8));
      return setPop({ id, sisi, lebar, panah: tengah - left, gaya: { left, bottom: vh - r.top + 16 } });
    }
    const tinggi = 90 + Math.ceil(n / 3) * 108, top = Math.max(8, Math.min(r.top - 24, vh - tinggi - 8));
    setPop({ id, sisi, lebar, panah: r.top + r.height / 2 - top, gaya: { left: r.right + 20, top } });
  }
  const terbuka = grup.find((g) => g.id === pop?.id);

  const q = cari.trim().toLowerCase();
  const inisial = (me?.user.nama ?? "PCP").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const panelCls = panel === "open" ? "flex" : panel === "closed" ? "hidden" : "hidden xl:flex";

  return (
    <>
      {/* ===== Desktop / tablet: rail gelap + panel terang ===== */}
      <aside className="fixed bottom-4 left-4 top-4 z-50 hidden gap-2 sm:flex" aria-label="Navigasi utama">
        {/* Rail */}
        <div className="flex w-[4.4rem] shrink-0 flex-col gap-2">
          <div className="rail flex flex-col items-center gap-1.5 rounded-[2.2rem] px-2 py-3">
            <Link href="/" title="Beranda" className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[1.45rem] w-[1.45rem]">
                <rect x="3.5" y="3.5" width="7" height="9" rx="1.8" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.8" />
                <rect x="13.5" y="11.5" width="7" height="9" rx="1.8" /><rect x="3.5" y="15.5" width="7" height="5" rx="1.8" />
              </svg>
            </Link>
            {grup.filter((g) => g.id !== "dashboard").map((g) => (
              <button key={g.id} type="button" title={g.judul} aria-label={g.judul} aria-expanded={pop?.id === g.id} aria-current={aktifDi(g) ? "page" : undefined}
                onClick={(e) => bukaGrup(g.id, e.currentTarget, "kiri")} className="rail-btn relative flex h-11 w-11 items-center justify-center rounded-2xl">
                <Ico name={g.ikon} className="h-[1.2rem] w-[1.2rem]" />
                {aktifDi(g) && <span className="absolute -left-[0.55rem] h-2 w-1 rounded-full bg-[var(--lime)]" />}
              </button>
            ))}
          </div>

          {/* Kapsul terang: ornamen vertikal */}
          <div className="side-panel relative flex min-h-0 flex-1 flex-col items-center justify-between overflow-hidden rounded-[2.2rem] py-4">
            <div className="flex h-24 items-end gap-[3px]" aria-hidden>
              {[5, 9, 14, 22, 30, 18, 12, 8, 6, 4].map((h, i) => (
                <span key={i} className="w-[2px] rounded-full" style={{ height: h, background: i === 4 ? "var(--lime-deep)" : "var(--ink)", opacity: i === 4 ? 1 : 0.35 }} />
              ))}
            </div>
            <p className="lbl whitespace-nowrap [writing-mode:vertical-rl] rotate-180">PCP · Dashboard</p>
          </div>

          <button type="button" onClick={togglePanel} aria-label="Buka atau tutup menu" title="Buka / tutup menu"
            className="rail mx-auto flex h-14 w-14 items-center justify-center rounded-full text-white transition-transform active:scale-95">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5">
              <path d="M6 9h12M6 15h12" />
            </svg>
          </button>
        </div>

        {/* Panel */}
        <div className={`side-panel ${panelCls} w-[16rem] shrink-0 flex-col rounded-[2.2rem] p-3`}>
          <div className="flex items-center gap-2.5 px-1 pb-3 pt-1">
            <span className="flex h-10 w-10 items-center justify-center rounded-[0.95rem] bg-[#15161a] text-[0.95rem] font-semibold text-white dark:bg-[var(--lime)] dark:text-[#15161a]">P</span>
            <span className="min-w-0 leading-tight">
              <b className="block truncate text-[0.95rem] font-semibold">PCP Dashboard</b>
              <span className="text-[0.7rem] text-slate-400">Ruang kerja penjualan</span>
            </span>
          </div>

          <label className="relative mb-3 block">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400">
              <circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" />
            </svg>
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari menu"
              className="w-full rounded-2xl bg-[rgba(21,22,26,0.05)] py-2.5 pl-9 pr-3 text-[0.85rem] outline-none placeholder:text-slate-500" />
          </label>

          <nav className="mb-3 flex min-h-0 flex-col gap-0.5 overflow-y-auto">
            {grup.map((g) => {
              const isi = g.menu.filter((k) => (aksi[k]?.label ?? items.find((t) => t.key === k)!.label).toLowerCase().includes(q));
              if (!isi.length) return null;
              return (
                <div key={g.id} className="mb-2">
                  <p className="lbl mb-1 px-2">{g.judul}</p>
                  {isi.map((k) => {
                    const a = aksi[k], t = items.find((x) => x.key === k);
                    const cls = "side-item flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-[0.9rem]";
                    return a
                      ? <button key={k} type="button" onClick={a.jalan} className={cls}><Ico name={a.ikon} className="h-[1.1rem] w-[1.1rem] opacity-80" /><span>{a.label}</span></button>
                      : <Link key={k} href={t!.href} aria-current={pathname === t!.href ? "page" : undefined} className={cls}><Ico name={k} className="h-[1.1rem] w-[1.1rem] opacity-80" /><span>{t!.label}</span></Link>;
                  })}
                </div>
              );
            })}
          </nav>

          <div className="mt-auto flex items-center gap-2.5 rounded-2xl bg-[var(--raised)] px-3 py-2.5 shadow-[var(--raised-shadow)]">
            <span className="mono text-[0.72rem] font-semibold tracking-wider">{inisial}</span>
            <span className="min-w-0 leading-tight">
              <b className="block truncate text-[0.82rem] font-medium">{me?.user.nama ?? "…"}</b>
              <span className="text-[0.68rem] text-slate-400">{me?.user.role === "admin" ? "Akun utama" : "Pengguna"}</span>
            </span>
          </div>
        </div>
      </aside>

      {/* ===== Mobile: top bar (logo + aksi) ===== */}
      <header className="glass-sidebar fixed inset-x-3 z-50 flex h-14 items-center justify-between rounded-2xl px-3 sm:hidden"
        style={{ top: "calc(0.75rem + env(safe-area-inset-top))" }}>
        <Link href="/" className="flex items-center gap-2.5" aria-label="Beranda">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#15161a] text-sm font-semibold text-white dark:bg-[var(--lime)] dark:text-[#15161a]">P</span>
          <span className="leading-tight">
            <b className="block text-[0.95rem] font-semibold tracking-tight">PCP Dashboard</b>
            <span className="lbl !text-[0.58rem]">Ruang kerja</span>
          </span>
        </Link>
      </header>

      {/* ===== Mobile: bar ikon menu di bawah ===== */}
      <nav aria-label="Navigasi utama"
        className="rail fixed inset-x-3 z-50 flex items-center justify-around rounded-[1.8rem] p-1.5 sm:hidden"
        style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
        {grup.map((g) => {
          const cls = "rail-btn relative flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl";
          const isi = <><Ico name={g.ikon} className="h-[1.2rem] w-[1.2rem]" /><span className="max-w-full truncate text-[0.6rem] font-medium leading-none">{g.id === "crm" ? "CRM" : g.judul}</span></>;
          return g.id === "dashboard"
            ? <Link key={g.id} href="/" onClick={() => setPop(null)} aria-current={pathname === "/" ? "page" : undefined} className={cls}>{isi}</Link>
            : <button key={g.id} type="button" aria-expanded={pop?.id === g.id} aria-current={aktifDi(g) ? "page" : undefined} onClick={(e) => bukaGrup(g.id, e.currentTarget, "bawah")} className={cls}>{isi}</button>;
        })}
      </nav>

      {pop && terbuka && (
        <>
          <div className="fixed inset-0 z-[60] bg-black/30" onClick={() => setPop(null)} />
          <div role="dialog" aria-label={terbuka.judul} style={{ ...pop.gaya, width: pop.lebar }}
            className="fixed z-[70] rounded-3xl border border-[#e5e7eb] bg-[#ffffff] p-5 text-[#15161a] shadow-2xl dark:border-[#2c2f37] dark:bg-[#1b1d22] dark:text-[#f3f4f6]">
            <p className="border-b-2 border-[var(--lime-deep)] pb-2 text-lg font-medium">{terbuka.judul}</p>
            <div className="mt-4 grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(3, terbuka.menu.length)}, minmax(0, 6rem))`, justifyContent: "center" }}>
              {terbuka.menu.map((k, n) => {
                const a = aksi[k], t = items.find((x) => x.key === k);
                const cls = `flex aspect-[4/4.2] flex-col items-center justify-center gap-2 rounded-2xl border px-1 text-center text-xs font-medium active:scale-95 ${WARNA[n % WARNA.length]} ${t?.href === pathname ? "ring-2 ring-current" : ""}`;
                const isi = <><Ico name={a?.ikon ?? k} className="h-7 w-7" /><span className="text-[#15161a] dark:text-[#f3f4f6]">{a?.label ?? t!.label}</span></>;
                return a
                  ? <button key={k} type="button" className={cls} onClick={() => { setPop(null); a.jalan(); }}>{isi}</button>
                  : <Link key={k} href={t!.href} className={cls} onClick={() => setPop(null)}>{isi}</Link>;
              })}
            </div>
            <span aria-hidden className={`absolute h-3 w-3 rotate-45 bg-[#ffffff] dark:bg-[#1b1d22] ${pop.sisi === "bawah" ? "-bottom-1.5" : "-left-1.5"}`}
              style={pop.sisi === "bawah" ? { left: pop.panah - 6 } : { top: pop.panah - 6 }} />
          </div>
        </>
      )}

      {ubahPw && <UbahPassword onClose={() => setUbahPw(false)} />}
    </>
  );
}
