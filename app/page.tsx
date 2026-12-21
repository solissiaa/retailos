"use client";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Warehouse,
  ChartNoAxesCombined,
  CalendarDays,
  Download,
  Plus,
  ChevronDown,
  Search,
  Bell,
  Menu,
  X,
  Store,
  Wallet,
  TrendingUp,
  ReceiptText,
  Layers3,
  Sun,
  Moon,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Product,
  Data,
  Order,
  Change,
  channels,
  fees,
  num,
  rub,
  totals,
  localChange,
} from "./model";
const pages = ["Обзор", "Заказы", "Товары", "Склад", "Аналитика"];
const icons = [
  LayoutDashboard,
  ShoppingBag,
  Package,
  Warehouse,
  ChartNoAxesCombined,
];
const labels = ["Выручка", "Прибыль", "Заказы", "Средний чек"];
const colors = ["#008c78", "#7760df", "#e88a39", "#4786db"];
const day = (age: number) => {
  const d = new Date();
  d.setDate(d.getDate() - age);
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
};
const format = (v: number, k: number) => (k === 2 ? num(v) : rub(v));
const storage = "retailos-demo-v1";
function ProductName({ p }: { p: Product }) {
  return (
    <div className="product">
      <img
        src={(process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/" + p.id + ".jpg"}
        alt=""
      />
      <div>
        <b>{p.name}</b>
        <small>ART-{1040 + p.id}</small>
      </div>
    </div>
  );
}
export default function Page() {
  const [data, set] = useState<Data>(),
    [api, server] = useState(false),
    [page, go] = useState(0),
    [days, period] = useState(30),
    [metric, measure] = useState(0),
    [query, search] = useState(""),
    [modal, show] = useState(""),
    [pid, choose] = useState(0),
    [qty, quantity] = useState(1),
    [channel, market] = useState(0),
    [oid, order] = useState(0),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [menu, toggle] = useState(false),
    [dark, theme] = useState(false),
    [limit, more] = useState(25),
    [filter, status] = useState("Все"),
    [notice, tell] = useState(""),
    [key, token] = useState("");
  useEffect(() => {
    async function load() {
      if (process.env.NEXT_PUBLIC_SERVER === "true") {
        const res = await fetch("/api/state");
        if (!res.ok) throw Error();
        set(await res.json());
        server(true);
      } else {
        const saved = localStorage.getItem(storage);
        if (saved) {
          const { today, data } = JSON.parse(saved);
          const shift = Math.max(0, Math.floor(Date.now() / 86400000) - today);
          data.orders.forEach((o: Order) => (o.age += shift));
          set(data);
        } else
          set(
            await (
              await fetch(
                (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/seed.json",
              )
            ).json(),
          );
      }
    }
    load().catch(() => fail("Не удалось загрузить данные. Обновите страницу."));
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        show("");
        toggle(false);
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => tell(""), 3000);
      return () => clearTimeout(id);
    }
  }, [notice]);
  if (!data) return <main>{error || "Загружаем RetailOS…"}</main>;
  const { products, orders } = data;
  const current = orders.filter((o) => o.age < days),
    prev = orders.filter((o) => o.age >= days && o.age < days * 2);
  const { values, split } = totals(current, products),
    before = totals(prev, products).values;
  const series = Array.from({ length: days }, (_, i) => {
    const a = days - 1 - i;
    return {
      date: day(a),
      now: totals(
        current.filter((o) => o.age === a),
        products,
      ).values,
      prev: totals(
        prev.filter((o) => o.age === a + days),
        products,
      ).values,
    };
  });
  const stats = products
    .map((p) => {
      const rows = current.filter((o) => o.pid === p.id && !o.returned),
        units = rows.reduce((s, o) => s + o.qty, 0);
      return {
        ...p,
        units,
        total: units * p.price,
        buy: Math.max(0, Math.ceil((units * 14) / days) - p.stock),
      };
    })
    .sort((a, b) => b.total - a.total);
  const low = stats
    .filter((p) => p.stock < 10)
    .sort((a, b) => a.stock - b.stock);
  const match = (s: string) =>
    s.toLowerCase().includes(query.trim().toLowerCase());
  const filtered = current
    .slice()
    .reverse()
    .filter(
      (o) =>
        match([o.id, products[o.pid].name, channels[o.channel]].join(" ")) &&
        (filter === "Все" || (filter === "Возвраты") === o.returned),
    );
  function nav(n: number) {
    go(n);
    search("");
    status("Все");
    more(25);
    toggle(false);
    show("");
    window.scrollTo(0, 0);
  }
  function open(type: string, id = 0, ref = 0) {
    fail("");
    choose(id);
    order(ref);
    quantity(1);
    market(0);
    token(crypto.randomUUID());
    show(type);
  }
  async function save() {
    if (busy || !data) return;
    wait(true);
    fail("");
    const a: Change = {
      action:
        modal === "Возврат"
          ? "return"
          : modal === "Поставка"
            ? "supply"
            : "sale",
      pid,
      qty,
      channel,
      order: oid,
      key,
    };
    try {
      let next;
      if (api) {
        const res = await fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(a),
        });
        const result = await res.json();
        if (!res.ok)
          throw Error(
            typeof result.detail === "string"
              ? result.detail
              : "Проверьте данные",
          );
        next = result;
      } else {
        next = localChange(data, a);
        localStorage.setItem(
          storage,
          JSON.stringify({
            today: Math.floor(Date.now() / 86400000),
            data: next,
          }),
        );
      }
      set(next);
      show("");
      tell(
        a.action === "sale"
          ? "Заказ создан"
          : a.action === "return"
            ? "Возврат оформлен"
            : "Поставка принята",
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function download() {
    const rows =
      page === 2 || page === 3
        ? [
            ["Артикул", "Товар", "Цена", "Остаток", "Продано", "Выручка"],
            ...stats
              .filter((p) => match(p.name + " " + (1040 + p.id)))
              .map((p) => [
                1040 + p.id,
                p.name,
                p.price,
                p.stock,
                p.units,
                p.total,
              ]),
          ]
        : [
            [
              "Заказ",
              "Дата",
              "Товар",
              "Канал",
              "Количество",
              "Сумма",
              "Статус",
            ],
            ...filtered.map((o) => [
              o.id,
              day(o.age),
              products[o.pid].name,
              channels[o.channel],
              o.qty,
              products[o.pid].price * o.qty,
              o.returned ? "Возврат" : "Оплачен",
            ]),
          ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + rows.map((row) => row.join(";")).join("\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    a.download = "RetailOS-" + pages[page] + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const card = (k: number) => {
    const Icon = [Wallet, TrendingUp, ShoppingBag, ReceiptText][k],
      diff = before[k] ? (values[k] / before[k] - 1) * 100 : 0;
    const ys = series.map((x) => x.now[k]),
      min = Math.min(...ys),
      max = Math.max(...ys);
    const points = ys
      .map((v, i) =>
        [(100 * i) / (days - 1), 34 - ((v - min) * 31) / (max - min || 1)].join(
          ",",
        ),
      )
      .join(" ");
    return (
      <button
        key={k}
        className={"card kpi " + (metric === k ? "active" : "")}
        onClick={() => measure(k)}
      >
        <span>
          <Icon size={17} color={colors[k]} />
          {labels[k]}
        </span>
        <strong>{format(values[k], k)}</strong>
        <div className="trend">
          <em className={diff < 0 ? "minus" : ""}>
            {before[k]
              ? (diff >= 0 ? "↗ +" : "↘ ") + diff.toFixed(1) + "%"
              : "нет базы"}
          </em>
          <svg viewBox="0 0 100 38">
            <defs>
              <linearGradient id={"g" + k} x2="0" y2="1">
                <stop stopColor={colors[k]} stopOpacity=".22" />
                <stop offset="100%" stopColor={colors[k]} stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon
              points={"0,38 " + points + " 100,38"}
              fill={"url(#g" + k + ")"}
            />
            <polyline
              points={points}
              fill="none"
              stroke={colors[k]}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </button>
    );
  };
  const a = (split[0] / (values[0] || 1)) * 100,
    b = (split[1] / (values[0] || 1)) * 100;
  const product = products[pid];
  return (
    <div className={dark ? "app dark" : "app"}>
      {menu && <div className="veil" onClick={() => toggle(false)} />}
      <aside className={menu ? "visible" : ""}>
        <div className="logo">
          <Layers3 size={32} color="#00a88d" strokeWidth={2.6} />
          RetailOS
        </div>
        <div className="shop">
          <Store />
          <div>
            <b>Forma Studio</b>
            <small>Демо-магазин</small>
          </div>
        </div>
        <small className="cap">УПРАВЛЕНИЕ</small>
        {pages.map((name, i) => {
          const Icon = icons[i];
          return (
            <button
              key={i}
              className={i === page ? "chosen" : ""}
              onClick={() => nav(i)}
            >
              <Icon />
              {name}
              {i === 3 && !!low.length && <em>{low.length}</em>}
            </button>
          );
        })}
        <button onClick={() => open("План закупок")}>
          <Sparkles />
          План закупок
        </button>
        <div className="foot">
          <button onClick={() => theme(!dark)}>
            {dark ? <Sun /> : <Moon />}
            {dark ? "Светлая" : "Тёмная"} тема
          </button>
          <div className="shop">
            <i>АЩ</i>
            <div>
              <b>Ангелина Щ.</b>
              <small>{api ? "FastAPI · Демо" : "Локальное демо"}</small>
            </div>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            onClick={() => toggle(true)}
            aria-label="Меню"
          >
            <Menu />
          </button>
          <h1>{pages[page]}</h1>
          <button
            className="bell"
            onClick={() => open("Остатки ниже нормы")}
            aria-label="Уведомления"
          >
            <Bell />
            {!!low.length && <u />}
          </button>
          <button
            className="primary"
            onClick={() => open(page === 3 ? "Поставка" : "Новый заказ")}
          >
            <Plus />
            {page === 3 ? "Поставка" : "Новый заказ"}
          </button>
        </header>
        <section className="toolbar">
          <label className="period">
            <CalendarDays />
            <select
              aria-label="Период"
              value={days}
              onChange={(e) => period(+e.target.value)}
            >
              {[7, 30, 90].map((n) => (
                <option key={n} value={n}>
                  {n} дней
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <span>
            {day(days - 1)} — {day(0)}
          </span>
          <button onClick={download}>
            <Download />
            Экспорт CSV
          </button>
        </section>
        {page === 0 || page === 4 ? (
          <>
            <section className="metrics">
              {labels.map((_, k) => card(k))}
            </section>
            <section className="grid">
              <article className="card">
                <h2>
                  Динамика{" "}
                  {["выручки", "прибыли", "заказов", "среднего чека"][metric]}
                </h2>
                <div className="legend">
                  <span>
                    <i />
                    Текущий период
                  </span>
                  <span>
                    <i />
                    Предыдущий
                  </span>
                </div>
                <div className="plot">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={series.map((x) => ({
                        date: x.date,
                        now: x.now[metric],
                        prev: x.prev[metric],
                      }))}
                      margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
                          <stop stopColor="#0eb89a" stopOpacity=".24" />
                          <stop
                            offset="100%"
                            stopColor="#0eb89a"
                            stopOpacity=".015"
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        vertical={false}
                        strokeDasharray="4 4"
                        stroke="var(--line)"
                      />
                      <XAxis
                        dataKey="date"
                        tickLine={false}
                        axisLine={false}
                        tickMargin={10}
                        minTickGap={23}
                        stroke="var(--muted)"
                      />
                      <YAxis
                        width={65}
                        tickLine={false}
                        axisLine={false}
                        stroke="var(--muted)"
                        tickFormatter={(v) =>
                          v >= 1000 ? num(v / 1000) + " тыс." : v
                        }
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--paper)",
                          border: "1px solid var(--line)",
                          borderRadius: 12,
                        }}
                        formatter={(v) => format(Number(v), metric)}
                      />
                      <Area
                        name="Предыдущий"
                        dataKey="prev"
                        stroke="#a8b4c6"
                        strokeWidth={2}
                        fill="none"
                        strokeDasharray="5 5"
                        type="monotone"
                        isAnimationActive={false}
                      />
                      <Area
                        name="Текущий"
                        dataKey="now"
                        stroke="#009d83"
                        strokeWidth={3}
                        fill="url(#wash)"
                        type="monotone"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </article>
              <article className="card">
                <h2>Каналы продаж</h2>
                <div
                  className="ring"
                  style={{
                    background: values[0]
                      ? "conic-gradient(#008f7b " +
                        a +
                        "%,#9275e7 " +
                        a +
                        "% " +
                        (a + b) +
                        "%,#f4af53 " +
                        (a + b) +
                        "%)"
                      : "var(--line)",
                  }}
                >
                  <div>
                    <small>Выручка</small>
                    <b>{rub(values[0])}</b>
                  </div>
                </div>
                {channels.map((c, i) => (
                  <div className="channel" key={c}>
                    <i
                      style={{
                        background: ["#008f7b", "#9275e7", "#f4af53"][i],
                      }}
                    />
                    {c}
                    <b>{rub(split[i])}</b>
                    <small>
                      {Math.round((split[i] * 100) / (values[0] || 1))}%
                    </small>
                  </div>
                ))}
              </article>
            </section>
            {page === 0 ? (
              <section className="grid">
                <article className="card">
                  <h2>
                    Топ товаров
                    <button onClick={() => nav(2)}>Все товары</button>
                  </h2>
                  {stats.slice(0, 4).map((p) => (
                    <div className="row" key={p.id}>
                      <ProductName p={p} />
                      <span>{p.units} шт.</span>
                      <b>{rub(p.total)}</b>
                    </div>
                  ))}
                </article>
                <article className="card">
                  <h2>
                    Низкий остаток
                    <button onClick={() => nav(3)}>На склад</button>
                  </h2>
                  {low.map((p) => (
                    <div className="row" key={p.id}>
                      <ProductName p={p} />
                      <em className="minus">{p.stock} шт.</em>
                    </div>
                  ))}
                  {!low.length && "Все позиции в наличии"}
                </article>
              </section>
            ) : (
              <article className="card">
                <h2>Экономика каналов</h2>
                {channels.map((c, i) => (
                  <div className="row" key={c}>
                    <b>{c}</b>
                    <span>Комиссия {fees[i]}%</span>
                    <b>
                      {rub(
                        totals(
                          current.filter((o) => o.channel === i),
                          products,
                        ).values[1],
                      )}
                    </b>
                  </div>
                ))}
                <p>
                  Прибыль = выручка − себестоимость − комиссия. Возвраты
                  исключены из периода продажи. Налоги, логистика и реклама не
                  учтены.
                </p>
              </article>
            )}
          </>
        ) : (
          <article className="card">
            <div className="tools">
              <Search />
              <input
                placeholder={
                  page === 1 ? "Заказ, товар или канал" : "Товар или артикул"
                }
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {page === 1 && (
                <select value={filter} onChange={(e) => status(e.target.value)}>
                  {["Все", "Оплаченные", "Возвраты"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {(page === 1
                      ? [
                          "Заказ",
                          "Товар",
                          "Канал",
                          "Кол-во",
                          "Сумма",
                          "Статус",
                          "",
                        ]
                      : [
                          "Товар",
                          "Цена",
                          "Себестоимость",
                          "Продано",
                          "Остаток",
                          "",
                        ]
                    ).map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {page === 1
                    ? filtered.slice(0, limit).map((o) => (
                        <tr key={o.id}>
                          <td>
                            №{o.id}
                            <small>{day(o.age)}</small>
                          </td>
                          <td>
                            <ProductName p={products[o.pid]} />
                          </td>
                          <td>{channels[o.channel]}</td>
                          <td>{o.qty}</td>
                          <td>{rub(o.qty * products[o.pid].price)}</td>
                          <td>
                            <em className={o.returned ? "minus" : ""}>
                              {o.returned ? "Возврат" : "Оплачен"}
                            </em>
                          </td>
                          <td>
                            {!o.returned && (
                              <button
                                onClick={() => open("Возврат", o.pid, o.id)}
                              >
                                <RotateCcw />
                                Вернуть
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    : stats
                        .filter((p) => match(p.name + " " + (1040 + p.id)))
                        .sort((a, b) => (page === 3 ? a.stock - b.stock : 0))
                        .map((p) => (
                          <tr key={p.id}>
                            <td>
                              <ProductName p={p} />
                            </td>
                            <td>{rub(p.price)}</td>
                            <td>{rub(p.cost)}</td>
                            <td>{p.units}</td>
                            <td>
                              <em className={p.stock < 10 ? "minus" : ""}>
                                {p.stock} шт.
                              </em>
                            </td>
                            <td>
                              <button
                                onClick={() =>
                                  open(
                                    page === 3 ? "Поставка" : "Новый заказ",
                                    p.id,
                                  )
                                }
                              >
                                {page === 3 ? "Пополнить" : "Продать"}
                              </button>
                            </td>
                          </tr>
                        ))}
                </tbody>
              </table>
            </div>
            {page === 1 && filtered.length > limit && (
              <button onClick={() => more(limit + 25)}>Показать ещё</button>
            )}
          </article>
        )}
        {notice && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}
      </main>
      {modal && (
        <div className="overlay" onClick={() => !busy && show("")}>
          <article
            className="card dialog"
            role="dialog"
            aria-label={modal}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>
              {modal}
              <button aria-label="Закрыть" onClick={() => show("")}>
                <X />
              </button>
            </h2>
            {modal === "План закупок" || modal === "Остатки ниже нормы" ? (
              <>
                <p>
                  {modal === "План закупок"
                    ? "Рекомендуемая закупка на 14 дней по средним продажам за " +
                      days +
                      " дней за вычетом остатков."
                    : "Меньше 10 единиц на складе."}
                </p>
                {(modal === "План закупок"
                  ? stats.filter((p) => p.buy)
                  : low
                ).map((p) => (
                  <div className="row" key={p.id}>
                    <ProductName p={p} />
                    <button
                      onClick={() => {
                        open("Поставка", p.id);
                        quantity(p.buy || 10);
                      }}
                    >
                      {modal === "План закупок" ? "+" + p.buy : p.stock} шт.
                    </button>
                  </div>
                ))}
                <button className="primary" onClick={() => nav(3)}>
                  Открыть склад
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save();
                }}
              >
                {modal === "Возврат" ? (
                  <p>
                    Вернуть заказ №{oid}? Товар «{product.name}» вернётся на
                    склад, а сумма будет вычтена из продаж.
                  </p>
                ) : (
                  <>
                    <label>
                      Товар
                      <select
                        value={pid}
                        onChange={(e) => choose(+e.target.value)}
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · {p.stock} шт.
                          </option>
                        ))}
                      </select>
                    </label>
                    {modal === "Новый заказ" && (
                      <label>
                        Канал продаж
                        <select
                          value={channel}
                          onChange={(e) => market(+e.target.value)}
                        >
                          {channels.map((c, i) => (
                            <option key={c} value={i}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label>
                      Количество
                      <input
                        required
                        type="number"
                        min="1"
                        max={modal === "Поставка" ? 10000 : product.stock}
                        value={qty || ""}
                        onChange={(e) => quantity(+e.target.value)}
                      />
                    </label>
                    <div className="row">
                      Итого
                      <b>
                        {rub(
                          qty *
                            (modal === "Поставка"
                              ? product.cost
                              : product.price),
                        )}
                      </b>
                    </div>
                  </>
                )}
                {error && <p role="alert">{error}</p>}
                <button disabled={busy} className="primary">
                  {modal === "Возврат"
                    ? "Подтвердить возврат"
                    : modal === "Поставка"
                      ? "Принять поставку"
                      : "Создать заказ"}
                </button>
              </form>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
