from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from .collector import CollectionError
from .service import Collector
from .store import SQLiteStore


def _default_database() -> Path:
    return Path(os.environ.get("DATAJEJAK_DB", "data/datajejak.sqlite3"))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="datajejak")
    subparsers = parser.add_subparsers(dest="command", required=True)
    collect = subparsers.add_parser("collect", help="fetch and store one validated source snapshot")
    collect.add_argument("--db", type=Path, default=_default_database(), help="local SQLite file")
    status = subparsers.add_parser("status", help="show local snapshot and successful collection history")
    status.add_argument("--db", type=Path, default=_default_database(), help="local SQLite file")
    args = parser.parse_args(argv)
    store = SQLiteStore(args.db)
    try:
        if args.command == "collect":
            result = Collector(store).collect()
            print(json.dumps(result.__dict__, sort_keys=True))
            return 0
        print(json.dumps({"snapshot": store.latest_snapshot(), "last_run": store.last_run(), "counts": store.counts()}))
        return 0
    except CollectionError as exc:
        print(f"collection failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
