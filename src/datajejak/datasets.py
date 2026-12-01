from __future__ import annotations

from dataclasses import dataclass
from typing import Literal
from urllib.parse import urlencode

OPEN_DOSM_API = "https://api.data.gov.my/opendosm"
PUBLISHER = "Department of Statistics Malaysia (DOSM)"
LICENSE = "CC BY 4.0"


@dataclass(frozen=True)
class DatasetSpec:
    dataset_id: str
    title: str
    source_url: str
    catalogue_url: str
    expected_columns: tuple[str, ...]
    key_columns: tuple[str, ...]
    numeric_columns: tuple[str, ...]
    expected_series: frozenset[str] | None = None
    transport: Literal["csv", "opendosm"] = "opendosm"
    api_limit: int = 1_000
    monthly: bool = True

    @property
    def request_url(self) -> str:
        if self.transport == "csv":
            return self.source_url
        query = urlencode(
            {
                "id": self.dataset_id,
                "limit": self.api_limit,
                "sort": ",".join(self.key_columns),
            }
        )
        return f"{OPEN_DOSM_API}?{query}"


TRADE_HEADLINE = DatasetSpec(
    dataset_id="trade_headline",
    title="Monthly Trade in Goods",
    source_url="https://storage.dosm.gov.my/trade/trade_headline.csv",
    catalogue_url="https://open.dosm.gov.my/data-catalogue/trade_headline",
    expected_columns=(
        "series",
        "date",
        "exports",
        "exports_domestic",
        "re_exports",
        "imports",
        "imports_retained",
        "total",
        "balance",
    ),
    key_columns=("date", "series"),
    numeric_columns=(
        "exports",
        "exports_domestic",
        "re_exports",
        "imports",
        "imports_retained",
        "total",
        "balance",
    ),
    expected_series=frozenset({"abs", "growth_yoy", "growth_mom"}),
    transport="csv",
)

LFS_MONTH = DatasetSpec(
    dataset_id="lfs_month",
    title="Monthly Principal Labour Force Statistics",
    source_url="https://storage.dosm.gov.my/labour/lfs_month.csv",
    catalogue_url="https://open.dosm.gov.my/data-catalogue/lfs_month",
    expected_columns=(
        "date",
        "lf",
        "lf_employed",
        "lf_unemployed",
        "lf_outside",
        "p_rate",
        "ep_ratio",
        "u_rate",
    ),
    key_columns=("date",),
    numeric_columns=(
        "lf",
        "lf_employed",
        "lf_unemployed",
        "lf_outside",
        "p_rate",
        "ep_ratio",
        "u_rate",
    ),
    api_limit=500,
)

IPI = DatasetSpec(
    dataset_id="ipi",
    title="Industrial Production Index (IPI)",
    source_url="https://storage.dosm.gov.my/ipi/ipi.csv",
    catalogue_url="https://open.dosm.gov.my/data-catalogue/ipi",
    expected_columns=("series", "date", "index", "index_sa"),
    key_columns=("date", "series"),
    numeric_columns=("index", "index_sa"),
    expected_series=frozenset({"abs", "growth_yoy", "growth_mom"}),
    api_limit=1_000,
)

DATASETS = {
    dataset.dataset_id: dataset for dataset in (TRADE_HEADLINE, LFS_MONTH, IPI)
}
