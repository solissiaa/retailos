import test from "node:test";
import assert from "node:assert/strict";
import { localChange, totals } from "./app/model.ts";

const sample = {
  products: [{ id: 0, name: "Сумка", price: 6990, cost: 3400, stock: 1 }],
  orders: [{ id: 1, pid: 0, qty: 1, returned: true, age: 5, channel: 0 }],
};
const sale = {
  action: "sale",
  pid: 0,
  qty: 1,
  channel: 1,
  order: 0,
  key: "sample",
};
test("Ozon commission and product cost reduce profit, returns restore stock", () => {
  const sold = localChange(sample, sale);
  assert.deepEqual(
    totals(sold.orders, sold.products).values,
    [6990, 2541.5, 1, 6990],
  );
  assert.equal(sold.products[0].stock, 0);
  assert.equal(sample.products[0].stock, 1);
  assert.throws(() => localChange(sold, sale));
  const refund = { ...sale, action: "return", order: 2 };
  const result = localChange(sold, refund);
  assert.equal(result.products[0].stock, 1);
  assert.deepEqual(totals(result.orders, result.products).values, [0, 0, 0, 0]);
  assert.throws(() => localChange(result, refund));
});
