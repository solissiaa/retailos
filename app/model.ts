export type Product = {
  id: number;
  name: string;
  price: number;
  cost: number;
  stock: number;
};
export type Order = {
  id: number;
  pid: number;
  qty: number;
  channel: number;
  age: number;
  returned: boolean;
};
export type Data = { products: Product[]; orders: Order[] };
export type Change = {
  action: "sale" | "return" | "supply";
  pid: number;
  order: number;
  channel: number;
  qty: number;
  key: string;
};
export const channels = ["Wildberries", "Ozon", "Свой сайт"];
export const fees = [18, 15, 3];
export const num = (v: number) => Math.round(v).toLocaleString("ru-RU");
export const rub = (v: number) => num(v) + " ₽";
export function totals(orders: Order[], products: Product[]) {
  let sales = 0,
    profit = 0,
    count = 0,
    split = [0, 0, 0];
  for (const o of orders)
    if (!o.returned) {
      const p = products[o.pid],
        v = p.price * o.qty;
      sales += v;
      profit += v - p.cost * o.qty - (v * fees[o.channel]) / 100;
      count++;
      split[o.channel] += v;
    }
  return { values: [sales, profit, count, count ? sales / count : 0], split };
}
export function localChange(data: Data, a: Change) {
  const copy = structuredClone(data);
  if (a.action === "return") {
    const o = copy.orders.find((o) => o.id === a.order);
    if (!o || o.returned) throw Error("Возврат уже оформлен");
    o.returned = true;
    copy.products[o.pid].stock += o.qty;
  } else {
    const p = copy.products[a.pid];
    if (a.action === "sale") {
      if (a.qty > p.stock) throw Error("Недостаточно товара");
      copy.orders.push({
        id: (copy.orders.at(-1)?.id ?? 1000) + 1,
        age: 0,
        pid: a.pid,
        qty: a.qty,
        channel: a.channel,
        returned: false,
      });
      p.stock -= a.qty;
    } else p.stock += a.qty;
  }
  return copy;
}
