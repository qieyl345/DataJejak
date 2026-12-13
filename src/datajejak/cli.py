from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from .collector import CollectionError
from .datasets import DATASETS
from .service import Collector
from .postgres_store import PostgresStore
from .store import SQLiteStore


def _default_database() -> Path:
    return Path(os.environ.get("DATAJEJAK_DB", "data/datajejak.sqlite3"))


def _require_writer_database_url() -> str:
    database_url = os.environ.get("DATAJEJAK_WRITER_DATABASE_URL", "").strip()
    if not database_url:
        raise CollectionError(
            "Missing required GitHub Actions secret DATAJEJAK_WRITER_DATABASE_URL. "
            "Add it under repository Settings > Secrets and variables > Actions > "
            "Repository secrets, using a PostgreSQL writer login granted to "
            "datajejak_collector. The connection string is never displayed."
        )
    if not database_url.lower().startswith(("postgresql://", "postgres://")):
        raise CollectionError(
            "DATAJEJAK_WRITER_DATABASE_URL must be a PostgreSQL connection URL. "
            "Update the repository Actions secret; its value is never displayed."
        )
    return database_url


def _add_storage_options(parser: argparse.ArgumentParser) -> None:
    storage = parser.add_mutually_exclusive_group()
    storage.add_argument("--db", type=Path, help="local SQLite file")
    storage.add_argument(
        "--database-url",
        help="PostgreSQL writer URL (defaults to DATAJEJAK_WRITER_DATABASE_URL)",
    )


def _store_from_args(args: argparse.Namespace):
    database_url = args.database_url or (
        os.environ.get("DATAJEJAK_WRITER_DATABASE_URL")
        if args.db is None
        else None
    )
    if database_url:
        return PostgresStore(database_url)
    return SQLiteStore(args.db or _default_database())


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="datajejak")
    subparsers = parser.add_subparsers(dest="command", required=True)
    collect = subparsers.add_parser("collect", help="fetch and store one validated source snapshot")
    _add_storage_options(collect)
    collect.add_argument("--dataset", choices=tuple(DATASETS), default="trade_headline")
    collect_all = subparsers.add_parser(
        "collect-all",
        help="collect each validated dataset serially; continue after individual source failures",
    )
    _add_storage_options(collect_all)
    subparsers.add_parser(
        "check-writer-config",
        help="validate the required PostgreSQL writer URL without displaying it",
    )
    status = subparsers.add_parser("status", help="show local snapshot and successful collection history")
    _add_storage_options(status)
    status.add_argument("--dataset", choices=tuple(DATASETS), default="trade_headline")
    args = parser.parse_args(argv)
    if args.command == "check-writer-config":
        try:
            _require_writer_database_url()
        except CollectionError as exc:
            print(f"configuration error: {exc}", file=sys.stderr)
            return 1
        print("Writer configuration is present; connection string was not displayed.")
        return 0

    store = _store_from_args(args)
    try:
        if args.command == "collect":
            result = Collector(store, spec=DATASETS[args.dataset]).collect()
            print(json.dumps(result.__dict__, sort_keys=True))
            return 0
        if args.command == "collect-all":
            results: list[dict[str, object]] = []
            failures: list[str] = []
            for spec in DATASETS.values():
                try:
                    result = Collector(store, spec=spec).collect()
                    results.append({"dataset_id": spec.dataset_id, **result.__dict__})
                except CollectionError as exc:
                    failures.append(f"{spec.dataset_id}: {exc}")
            print(json.dumps({"results": results, "failures": failures}, sort_keys=True))
            if failures:
                for failure in failures:
                    print(f"collection failed: {failure}", file=sys.stderr)
                return 1
            return 0
        print(
            json.dumps(
                {
                    "dataset_id": args.dataset,
                    "snapshot": store.latest_snapshot(args.dataset),
                    "last_run": store.last_run(args.dataset),
                    "counts": store.counts(),
                },
                sort_keys=True,
            )
        )
        return 0
    except CollectionError as exc:
        print(f"collection failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
