export const officialDataset = {
  id: "trade_headline",
  title: "Monthly Trade in Goods",
  publisher: "Department of Statistics Malaysia (DOSM)",
  sourceUrl: "https://storage.dosm.gov.my/trade/trade_headline.csv",
  catalogueUrl: "https://open.dosm.gov.my/data-catalogue/trade_headline",
  status: "unconfigured" as const,
  lastSuccessfulCheck: null,
};

export const officialUnavailableMessage =
  "The official source is identified, but this web app has no connected snapshot service. Live values and check history are unavailable.";

export interface OfficialOverviewResponse {
  status: "unconfigured";
  message: string;
  datasets: Array<typeof officialDataset>;
  recentChanges: null;
}

export interface OfficialDatasetResponse {
  status: "unconfigured";
  message: string;
  dataset: typeof officialDataset;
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

export function getOfficialOverview(): OfficialOverviewResponse {
  return {
    status: "unconfigured",
    message: officialUnavailableMessage,
    datasets: [officialDataset],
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
