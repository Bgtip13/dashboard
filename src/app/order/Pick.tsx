"use client";
import SearchSelect from "@/components/SearchSelect";

export function Pick({ options, value, onPick, placeholder }: { options: { id: string; name: string }[]; value: string; onPick: (id: string) => void; placeholder: string }) {
  const items = [{ value: "", label: placeholder }, ...options.map((o) => ({ value: o.id, label: o.name })).sort((a, b) => a.label.localeCompare(b.label))];
  return <div className="w-64 max-w-full"><SearchSelect value={value} onChange={onPick} items={items} ariaLabel={placeholder} placeholder="Ketik untuk mencari…" /></div>;
}
