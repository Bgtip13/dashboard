"use client";
import { useState } from "react";
import { cetakSatuHalaman } from "@/lib/print";

/** Tombol "Cetak": mencetak halaman ini memenuhi satu lembar, sesuai filter yang sedang aktif. */
export default function CetakButton() {
  const [sibuk, setSibuk] = useState(false);
  return (
    <button type="button" disabled={sibuk} className="btn-ghost no-print"
      title="Cetak satu halaman penuh sesuai filter yang dipilih"
      onClick={async () => {
        setSibuk(true);
        try { await cetakSatuHalaman(); } finally { setSibuk(false); }
      }}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
        <path d="M7 9V3.5h10V9M7 17.5H4.5v-7A1.5 1.5 0 0 1 6 9h12a1.5 1.5 0 0 1 1.5 1.5v7H17M7 14h10v6.5H7Z" />
      </svg>
      {sibuk ? "Menyiapkan…" : "Cetak"}
    </button>
  );
}
