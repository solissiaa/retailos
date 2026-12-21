import os, subprocess, sys, json


def test_tools():
    messages = [
        (
            "initialize",
            {
                "protocolVersion": "2025-06-18",
                "capabilities": {},
                "clientInfo": {"name": "check", "version": "1"},
            },
        ),
        ("notifications/initialized", {}),
        ("tools/list", {}),
    ]
    wire = "".join(
        json.dumps(
            dict(jsonrpc="2.0", method=m, params=p, **({} if i == 1 else {"id": i}))
        )
        + "\n"
        for i, (m, p) in enumerate(messages)
    )
    proc = subprocess.run(
        [sys.executable, "analyst.py"],
        input=wire,
        text=True,
        capture_output=True,
        timeout=15,
        check=True,
    )
    results = [json.loads(line) for line in proc.stdout.splitlines()]
    names = {
        t["name"] for r in results if r.get("id") == 2 for t in r["result"]["tools"]
    }
    assert names == {"get_sales_report", "purchase_plan", "get_inventory"}
