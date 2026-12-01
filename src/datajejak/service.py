from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Protocol

from .collector import (
    Dataset,
    Download,
    fetch_csv,
    fetch_open_dosm,
    parse_api_json,
    parse_csv,
)
from .datasets import TRADE_HEADLINE, DatasetSpec


@dataclass(frozen=True)
class CollectionResult:
    outcome: str
    snapshot_id: int
    row_count: int
    content_hash: str


class SnapshotStore(Protocol):
    def record_success(self, dataset: Dataset, source_url: str) -> tuple[str, int]: ...


class Collector:
    def __init__(
        self,
        store: SnapshotStore,
        downloader: Callable[[], Download] | None = None,
        source_url: str | None = None,
        spec: DatasetSpec = TRADE_HEADLINE,
    ):
        self.store = store
        if downloader is not None:
            self.downloader = downloader
        elif spec.transport == "csv":
            self.downloader = lambda: fetch_csv(spec.source_url)
        else:
            self.downloader = lambda: fetch_open_dosm(spec)
        self.source_url = source_url or spec.request_url
        self.spec = spec

    def collect(self) -> CollectionResult:
        download = self.downloader()
        if self.spec.transport == "csv":
            dataset = parse_csv(download.body, download.content_length, self.spec)
        else:
            dataset = parse_api_json(download.body, download.content_length, self.spec)
        outcome, snapshot_id = self.store.record_success(dataset, self.source_url)
        return CollectionResult(outcome, snapshot_id, len(dataset.rows), dataset.content_hash)
