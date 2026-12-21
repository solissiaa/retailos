import random, json
from pathlib import Path

random.seed(47)
products = []
for i, (name, price, cost, stock) in enumerate(
    [
        ("Кроссовки Air Red", 8990, 4520, 32),
        ("Футболка Essential", 2490, 980, 5),
        ("Куртка Biker", 14990, 8300, 14),
        ("Сумка Mini", 6990, 3400, 3),
        ("Джинсы Straight", 5490, 2600, 21),
        ("Часы Classic", 9990, 5400, 7),
        ("Худи Oversize", 4990, 2300, 42),
        ("Очки Forma", 3490, 1450, 18),
    ]
):
    products.append(dict(id=i, name=name, price=price, cost=cost, stock=stock))
orders = []
for age in reversed(range(180)):
    n = int(random.uniform(6, 15) * (1.25 if age < 30 else 1))
    for _ in range(n):
        orders.append(
            dict(
                id=len(orders) + 1001,
                age=age,
                pid=random.choices(range(8), [20, 17, 8, 14, 9, 6, 14, 12])[0],
                qty=random.choice([1, 1, 1, 1, 2]),
                channel=random.choices(range(3), [48, 32, 20])[0],
                returned=random.random() < 0.065,
            )
        )
Path("public/seed.json").write_text(
    json.dumps(dict(products=products, orders=orders), ensure_ascii=False)
)
