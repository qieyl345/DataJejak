export interface OfficialDatasetRecord {
  id: string;
  title: string;
  publisher: "Department of Statistics Malaysia (DOSM)",
  sourceUrl: string;
  catalogueUrl: string;
  license: "CC BY 4.0";
  updateCadence: "Monthly";
  status: "unconfigured";
  lastSuccessfulCheck: null;
}

const tradeHeadlineDataset: OfficialDatasetRecord = {
  id: "trade_headline",
  title: "Monthly Trade in Goods",
  publisher: "Department of Statistics Malaysia (DOSM)",
  sourceUrl: "https://storage.dosm.gov.my/trade/trade_headline.csv",
  catalogueUrl: "https://open.dosm.gov.my/data-catalogue/trade_headline",
  license: "CC BY 4.0",
  updateCadence: "Monthly",
  status: "unconfigured",
  lastSuccessfulCheck: null,
};

export const officialDataset = tradeHeadlineDataset;
export const officialDatasets: OfficialDatasetRecord[] = [
  tradeHeadlineDataset,
  {
    id: "lfs_month",
    title: "Monthly Principal Labour Force Statistics",
    publisher: "Department of Statistics Malaysia (DOSM)",
    sourceUrl: "https://storage.dosm.gov.my/labour/lfs_month.csv",
    catalogueUrl: "https://open.dosm.gov.my/data-catalogue/lfs_month",
    license: "CC BY 4.0",
    updateCadence: "Monthly",
    status: "unconfigured",
    lastSuccessfulCheck: null,
  },
  {
    id: "ipi",
    title: "Industrial Production Index (IPI)",
    publisher: "Department of Statistics Malaysia (DOSM)",
    sourceUrl: "https://storage.dosm.gov.my/ipi/ipi.csv",
    catalogueUrl: "https://open.dosm.gov.my/data-catalogue/ipi",
    license: "CC BY 4.0",
    updateCadence: "Monthly",
    status: "unconfigured",
    lastSuccessfulCheck: null,
  },
];

export const officialUnavailableMessage =
  "The official source is identified, but this web app has no connected snapshot service. Live values and check history are unavailable.";

export interface OfficialOverviewResponse {
  status: "unconfigured";
  message: string;
  datasets: OfficialDatasetRecord[];
  recentChanges: null;
}

export interface OfficialDatasetResponse {
  status: "unconfigured";
  message: string;
  dataset: OfficialDatasetRecord;
  revisionCount: null;
  snapshotHistory: null;
  series: null;
}

export interface OfficialCompareResponse {
  status: "unconfigured";
  message: string;
  snapshots: null;
  changes: null;
}

export interface OfficialImpactResponse {
  status: "unconfigured";
  message: string;
  dataset: typeof officialDataset;
  availableSeries: null;
  snapshots: null;
}

export interface OfficialCitationResponse {
  status: "unconfigured";
  message: string;
  dataset: typeof officialDataset;
  sourceUrl: string;
  snapshotDate: null;
  contentHash: null;
}

export function getOfficialOverview(): OfficialOverviewResponse {
  return {
    status: "unconfigured",
    message: officialUnavailableMessage,
    datasets: officialDatasets,
    recentChanges: null,
  };
}

export function getOfficialDataset(): OfficialDatasetResponse {
  return {
    status: "unconfigured",
    message: officialUnavailableMessage,
    dataset: officialDataset,
    revisionCount: null,
    snapshotHistory: null,
    series: null,
  };
}

export function getOfficialCompare(): OfficialCompareResponse {
  return {
    status: "unconfigured",
    message: officialUnavailableMessage,
    snapshots: null,
    changes: null,
  };
}

export function getOfficialImpact(): OfficialImpactResponse {
  return {
    status: "unconfigured",
    message: officialUnavailableMessage,
    dataset: officialDataset,
    availableSeries: null,
    snapshots: null,
  };
}

export function getOfficialCitation(): OfficialCitationResponse {
  return {
    status: "unconfigured",
    message: officialUnavailableMessage,
    dataset: officialDataset,
    sourceUrl: officialDataset.sourceUrl,
    snapshotDate: null,
    contentHash: null,
  };
}
