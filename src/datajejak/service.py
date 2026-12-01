from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from .collector import SOURCE_URL, Dataset, Downloader, fetch_csv, parse_csv
from .store import SQLiteStore


@dataclass(frozen=True)
class CollectionResult:
    outcome: str
    snapshot_id: int
    row_count: int
    content_hash: str


class Collector:
    def __init__(
        self,
        store: SQLiteStore,
        downloader: Downloader = fetch_csv,
        source_url: str = SOURCE_URL,
    ):
        self.store = store
        self.downloader = downloader
        self.source_url = source_url

    def collect(self) -> CollectionResult:
        download = self.downloader()
        dataset: Dataset = parse_csv(download.body, download.content_length)
        outcome, snapshot_id = self.store.record_success(dataset, self.source_url)
        return CollectionResult(outcome, snapshot_id, len(dataset.rows), dataset.content_hash)
