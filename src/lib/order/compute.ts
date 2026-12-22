/* eslint-disable @typescript-eslint/no-explicit-any -- baris Supabase */
import { priceAt, reconcile, type Item, type Sale } from "./engine";
import { convert, rowUnit } from "./units";

export function toSales(products: any[], convs: any[], rows: any[]) {
  const base = new Map(products.map((p) => [p.id, p.base_unit as string | null]));
  const byId = new Map(products.map((p) => [p.id, p]));
  const sales: Sale[] = rows.filter((r) => r.active).map((r) => {
    // qty dikonversi ke satuan dasar; bila tidak bisa, unit null (tidak dialokasikan)
    const c = convert(Number(r.quantity), rowUnit(r, byId.get(r.product_id)), base.get(r.product_id) ?? null, r.product_id, convs);
    return { seq: Number(String(r.source_row_identifier).split("|").pop()), id: r.id, customerId: r.customer_id, productId: r.product_id, date: r.transaction_date ?? "", qty: c?.qty ?? Number(r.quantity), amount: Number(r.sales_amount), unit: c?.unit ?? null };
  });
  return { base, sales };
}

export function compute(products: any[], convs: any[], salesRows: any[], orders: any[], rows: any[]) {
  const { base, sales } = toSales(products, convs, salesRows);
  const head = new Map(orders.map((o) => [o.id, o]));
  const items: Item[] = rows.map((r) => {
    const o = head.get(r.order_id)!;
    const c = r.normalized_qty != null ? { qty: Number(r.normalized_qty), unit: r.base_unit as string }
      : convert(Number(r.ordered_qty), r.original_unit, base.get(r.product_id) ?? null, r.product_id, convs);
    const it = { id: r.id, customerId: o.customer_id, productId: r.product_id, orderDate: o.order_date, createdAt: o.created_at, qty: c?.qty ?? Number(r.ordered_qty), unit: c?.unit ?? null, cancelled: o.status === "CANCELLED" || r.status === "CANCELLED" };
    return { ...it, price: r.unit_price_snapshot != null ? Number(r.unit_price_snapshot) : priceAt(sales, it).price };
  });
  const result = reconcile(items, sales);
  return { sales, ...result };
}
