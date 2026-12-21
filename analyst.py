"""Read-only stdio MCP. Requires a running RetailOS API."""

import os, math, httpx
from mcp.server.mcpserver import MCPServer

mcp = MCPServer("RetailOS")


def snapshot():
    return (
        httpx.get(
            os.getenv("RETAIL_API", "http://127.0.0.1:8317") + "/api/state", timeout=10
        )
        .raise_for_status()
        .json()
    )


@mcp.tool()
def get_inventory() -> list[dict]:
    """Текущие складские остатки, цены и себестоимость в рублях."""
    return snapshot()["products"]


@mcp.tool()
def get_sales_report(days: int = 30) -> dict:
    """Продажи и прибыль за последние 1–90 дней. Прибыль учитывает только себестоимость и комиссию."""
    if not 1 <= days <= 90:
        raise ValueError("days: 1–90")
    data = snapshot()
    result = {}
    for i, (name, fee) in enumerate(
        [("Wildberries", 18), ("Ozon", 15), ("Свой сайт", 3)]
    ):
        orders = [o for o in data["orders"] if o["channel"] == i and o["age"] < days]
        sold = [o for o in orders if not o["returned"]]

        def amount(field):
            return sum(data["products"][o["pid"]][field] * o["qty"] for o in sold)

        total = amount("price")
        result[name] = dict(
            revenue=total,
            profit=round(total * (100 - fee) / 100 - amount("cost"), 2),
            orders=len(sold),
            returns=len(orders) - len(sold),
        )
    return result


@mcp.tool()
def purchase_plan(days: int = 30) -> list[dict]:
    """Пополнение запасов на 14 дней по средним продажам. Период наблюдения от 1 до 90 дней."""
    if not 1 <= days <= 90:
        raise ValueError("days: 1–90")
    data = snapshot()
    plan = []
    for p in data["products"]:
        sold = sum(
            o["qty"]
            for o in data["orders"]
            if not o["returned"] and o["age"] < days and o["pid"] == p["id"]
        )
        qty = math.ceil(sold * 14 / days) - p["stock"]
        if qty > 0:
            plan.append(dict(product=p["name"], quantity=qty, budget=qty * p["cost"]))
    return plan


if __name__ == "__main__":
    mcp.run()
