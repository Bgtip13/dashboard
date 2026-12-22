"use client";
import { useState } from "react";

/** Pilihan yang bisa dicari dengan mengetik. Pasang <datalist id={list}> sekali di halaman. */
export function Pick({ list, options, value, onPick, placeholder }: { list: string; options: { id: string; name: string }[]; value: string; onPick: (id: string) => void; placeholder: string }) {
  const [text, setText] = useState("");
  return <input list={list} placeholder={placeholder} className="w-64 max-w-full rounded-lg border border-slate-400/40 bg-transparent px-2 py-1.5 text-sm"
    value={options.find((o) => o.id === value)?.name ?? text}
    onChange={(e) => { setText(e.target.value); onPick(options.find((o) => o.name.toLowerCase() === e.target.value.toLowerCase())?.id ?? ""); }} />;
}
