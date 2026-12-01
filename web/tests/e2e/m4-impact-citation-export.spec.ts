import { expect, test } from "@playwright/test";
import {
  calculateDemoImpact,
  compareDemoSnapshots,
  demoDataset,
  getDemoSnapshot,
  type DemoRowChange,
} from "../../src/lib/demo";
import { getDemoCitation, hashDemoSnapshot } from "../../src/lib/citation";
import { buildDemoComparisonCsv, csvCell, MAX_CSV_ROWS } from "../../src/lib/csv";

const earlier = getDemoSnapshot("snapshot-2025-07");
const later = getDemoSnapshot("snapshot-2025-08");

if (!earlier || !later) {
  throw new Error("The M4 synthetic snapshot fixtures are missing.");
}

test("impact uses matching months, valid units, and flags direction reversals", async ({
  page,
  request,
}) => {
  const impact = calculateDemoImpact(
    earlier,
    later,
    "preorders",
    "2025-03",
    "2025-04",
    "total",
  );
  expect(impact.aggregateChange).toBe(-1);
  expect(impact.unit).toBe("synthetic count");
  expect(impact.directionReversal).toBe(true);
  expect(impact.reversalPeriods).toEqual(["2025-04-01"]);

  const missing = calculateDemoImpact(
    earlier,
    later,
    "sales",
    "2025-01",
    "2025-04",
    "average",
  );
  expect(missing.aggregateChange).toBe(145);
  expect(missing.matchingPeriodCount).toBe(2);
  expect(missing.periods.filter((period) => !period.matched)).toHaveLength(2);
  expect(() =>
    calculateDemoImpact(
      earlier,
      later,
      "growth_mom",
      "2025-02",
      "2025-03",
      "total",
    ),
  ).toThrow(/not meaningful for this rate series/);

  const invalidRateTotal = await request.get(
    "/api/demo/impact?previous=snapshot-2025-07&current=snapshot-2025-08&series=growth_mom&start=2025-02&end=2025-03&aggregation=total",
  );
  expect(invalidRateTotal.status()).toBe(400);

  const excessiveRange = await request.get(
    "/api/demo/impact?previous=snapshot-2025-07&current=snapshot-2025-08&series=sales&start=2010-01&end=2020-01&aggregation=average",
  );
  expect(excessiveRange.status()).toBe(400);

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/demo/impact");
  await expect(page.getByText("SYNTHETIC DEMO", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Direction reversal within the selected range" }),
  ).toBeVisible();
  await expect(page.getByText("-1 synthetic count")).toBeVisible();
  await page.getByLabel("Series", { exact: true }).selectOption("sales");
  await page.getByLabel("From month").fill("2025-01");
  await page.getByLabel("Through month").fill("2025-04");
  await expect(page.getByText("2 matching of 4 months")).toBeVisible();
  await expect(page.getByText("Missing from earlier").first()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("citation text and permalink include the stable snapshot identity", async ({ page }) => {
  const citation = getDemoCitation(later);
  const reordered = {
    ...later,
    columns: [...later.columns].reverse(),
    rows: [...later.rows].reverse(),
  };
  expect(hashDemoSnapshot(reordered)).toBe(citation.contentHash);
  expect(citation.contentHash).toMatch(/^[a-f0-9]{64}$/);
  expect(citation.citationText).toContain(demoDataset.name);
  expect(citation.citationText).toContain(demoDataset.id);
  expect(citation.citationText).toContain(citation.source);
  expect(citation.citationText).toContain(later.capturedAt);
  expect(citation.citationText).toContain(citation.contentHash);
  expect(citation.stableUrl).toContain(`hash=${citation.contentHash}`);
  expect(citation.stableUrl).toContain(`dataset=${demoDataset.id}`);
  expect(citation.stableUrl).toContain(`snapshot_date=${later.capturedAt}`);

  const changedContent = {
    ...later,
    rows: later.rows.map((row, index) =>
      index === 0 ? { ...row, value: (row.value ?? 0) + 1 } : row,
    ),
  };
  expect(hashDemoSnapshot(changedContent)).not.toBe(citation.contentHash);

  await page.goto(citation.stableUrl);
  await expect(
    page.getByRole("heading", { name: "Citation", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(citation.contentHash, { exact: false }).first()).toBeVisible();
  await expect(page.getByText(citation.source, { exact: true })).toBeVisible();
  await expect(page.getByText(/not a publication date/)).toBeVisible();
  await page.goto(citation.stableUrl.replace(citation.contentHash, "0".repeat(64)));
  await expect(
    page.getByRole("alert").filter({ hasText: "does not match the saved fixture" }),
  ).toBeVisible();
});

test("comparison CSV carries attribution and bounds, escapes formulas, and enforces limits", async ({
  request,
}) => {
  const comparison = compareDemoSnapshots(earlier, later, "sales");
  const csv = buildDemoComparisonCsv(
    earlier,
    later,
    comparison.changes,
    "2025-03",
    "2025-04",
  );
  const earlierCitation = getDemoCitation(earlier);
  const laterCitation = getDemoCitation(later);
  expect(csv).toContain(demoDataset.id);
  expect(csv).toContain(earlierCitation.source);
  expect(csv).toContain(earlierCitation.contentHash);
  expect(csv).toContain(laterCitation.contentHash);
  expect(csv).toContain('"2025-03","2025-04"');
  expect(csvCell(" =HYPERLINK(\"https://example.test\")")).toBe(
    `"\' =HYPERLINK(""https://example.test"")"`,
  );
  expect(csvCell(-12)).toBe("-12");

  const inRangeChange = comparison.changes.find(
    (change) => change.period === "2025-03-01",
  );
  if (!inRangeChange) throw new Error("The expected synthetic change is missing.");
  const tooManyChanges = Array.from(
    { length: MAX_CSV_ROWS + 1 },
    () => inRangeChange as DemoRowChange,
  );
  expect(() =>
    buildDemoComparisonCsv(
      earlier,
      later,
      tooManyChanges,
      "2025-03",
      "2025-04",
    ),
  ).toThrow(/limited to 10000 change rows/);

  const response = await request.get(
    "/api/demo/export?previous=snapshot-2025-07&current=snapshot-2025-08&start=2025-03&end=2025-04&filter=all",
  );
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/csv");
  expect(response.headers()["content-disposition"]).toContain("attachment");
  expect(await response.text()).toContain(laterCitation.contentHash);

  const invalidRange = await request.get(
    "/api/demo/export?previous=snapshot-2025-07&current=snapshot-2025-08&start=2010-01&end=2020-01",
  );
  expect(invalidRange.status()).toBe(400);
});

test("official M4 pages do not substitute synthetic snapshots", async ({ page }) => {
  await page.goto("/impact");
  await expect(
    page.getByRole("heading", { name: "No official impact can be calculated" }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: /synthetic impact example/ })).toBeVisible();
  await expect(page.getByText("SYNTHETIC DEMO", { exact: true })).toHaveCount(0);

  await page.goto("/citation");
  await expect(
    page.getByRole("heading", { name: "No official snapshot is available to cite" }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByText("Unavailable; no official snapshot content is connected"),
  ).toBeVisible();
  await expect(page.getByText(/SHA-256 · [a-f0-9]{64}/)).toHaveCount(0);
});
