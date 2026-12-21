"""Transactional reference API for the RetailOS portfolio demo."""

import json, os
from datetime import date, timedelta
from pathlib import Path
from uuid import UUID
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import (
    create_engine,
    MetaData,
    Table,
    Column,
    Integer,
    String,
    Date,
    Boolean,
    ForeignKey,
    select,
    insert,
    update,
    UniqueConstraint,
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

engine = create_engine(os.getenv("DATABASE_URL", "sqlite:///retail.db"))
meta = MetaData()
products = Table(
    "products",
    meta,
    Column("id", Integer, primary_key=True, autoincrement=False),
    Column("name", String, nullable=False),
    Column("price", Integer),
    Column("cost", Integer),
    Column("stock", Integer),
)
orders = Table(
    "orders",
    meta,
    Column("id", Integer, primary_key=True),
    Column("pid", ForeignKey("products.id")),
    Column("qty", Integer),
    Column("channel", Integer),
    Column("day", Date),
    Column("returned", Boolean),
)
events = Table(
    "events",
    meta,
    Column("key", String, primary_key=True),
    Column("payload", String),
    Column("day", Date),
)


def initialize():
    meta.create_all(engine)
    with engine.begin() as db:
        if db.scalar(select(products.c.name).limit(1)):
            return
        seed = json.loads(Path("public/seed.json").read_text())
        db.execute(insert(products), seed["products"])
        for item in seed["orders"]:
            item["day"] = date.today() - timedelta(days=item.pop("age"))
            item.pop("id")
        db.execute(insert(orders), seed["orders"])


initialize()
app = FastAPI(title="RetailOS", version="1.0")


@app.get("/api/state")
def state():
    with engine.begin() as db:
        ps = db.execute(select(products).order_by(products.c.id)).mappings().all()
        rows = db.execute(select(orders).order_by(orders.c.id)).mappings()
        return dict(
            products=[dict(p) for p in ps],
            orders=[dict(r, age=(date.today() - r.day).days) for r in rows],
        )


class Action(BaseModel):
    key: UUID
    action: str = Field(pattern="^(sale|return|supply)$")
    pid: int = Field(ge=0)
    qty: int = Field(ge=1, le=10000)
    channel: int = Field(ge=0, le=2)
    order: int = 0


@app.post("/api/action")
def apply(a: Action):
    payload = a.model_dump_json()
    try:
        with engine.begin() as db:
            db.execute(
                insert(events).values(key=str(a.key), payload=payload, day=date.today())
            )
            p = products.c
            if a.action == "return":
                row = db.execute(
                    update(orders)
                    .where(orders.c.id == a.order, orders.c.returned.is_(False))
                    .values(returned=True)
                    .returning(orders.c.pid, orders.c.qty)
                ).first()
                if not row:
                    raise HTTPException(409, "Заказ уже возвращён или не найден")
                db.execute(
                    update(products)
                    .where(p.id == row.pid)
                    .values(stock=p.stock + row.qty)
                )
            else:
                sale = a.action == "sale"
                stmt = update(products).where(p.id == a.pid)
                if sale:
                    stmt = stmt.where(p.stock >= a.qty)
                if not db.execute(
                    stmt.values(stock=p.stock + (-a.qty if sale else a.qty))
                ).rowcount:
                    raise HTTPException(409, "Проверьте товар и доступный остаток")
                if sale:
                    db.execute(
                        insert(orders).values(
                            pid=a.pid,
                            qty=a.qty,
                            channel=a.channel,
                            returned=False,
                            day=date.today(),
                        )
                    )
    except IntegrityError:
        with engine.connect() as db:
            if (
                db.scalar(select(events.c.payload).where(events.c.key == str(a.key)))
                != payload
            ):
                raise HTTPException(409, "Конфликт операции")
    return state()


frontend = os.getenv("FRONTEND_DIR", "out")
if Path(frontend).is_dir():
    app.mount("/", StaticFiles(directory=frontend, html=True))
