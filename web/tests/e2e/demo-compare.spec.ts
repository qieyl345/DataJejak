import { expect, test } from "@playwright/test";

test("compares synthetic snapshots and exposes every change type", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/demo");

  await expect(page.getByText("SYNTHETIC DEMO", { exact: true })).toBeVisible();
  await expect(page.getByText("Paper Kite Studio order ledger", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Compare snapshots" }),
  ).toBeVisible();

  const earlierCards = page.getByRole("button", { name: /as earlier snapshot$/ });
  const laterCards = page.getByRole("button", { name: /as later snapshot$/ });
  const selectedPair = page.getByRole("region", { name: "Selected comparison pair" });
  await expect(earlierCards).toHaveCount(3);
  await expect(laterCards).toHaveCount(3);
  await expect(earlierCards.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(laterCards.nth(2)).toHaveAttribute("aria-pressed", "true");
  await expect(selectedPair).toContainText("Snapshot 02 · 2025-07-01");
  await expect(selectedPair).toContainText("Snapshot 03 · 2025-08-01");

  await earlierCards.first().focus();
  await earlierCards.first().press("Enter");
  await expect(earlierCards.first()).toHaveAttribute("aria-pressed", "true");
  await expect(selectedPair).toContainText("Archive 01 · 2025-06-01");
  await earlierCards.nth(1).click();
  await expect(earlierCards.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(selectedPair).toContainText("Snapshot 02 · 2025-07-01");
  await expect(
    page.getByRole("img", { name: "Sales value (synthetic RM) snapshot comparison chart" }),
  ).toBeVisible();

  for (const [period, series, kind] of [
    ["2024-12-01", "sales", "Historical backfill"],
    ["2025-02-01", "sales", "Revised value"],
    ["2025-02-01", "preorders", "Removed"],
    ["2025-03-01", "sales", "Restored"],
    ["2025-04-01", "sales", "New period"],
  ]) {
    await expect(
      page.getByRole("row", { name: new RegExp(`${period} ${series} .*${kind}`) }),
    ).toBeVisible();
  }
  await expect(page.getByText(/Schema change:.*giftWraps/)).toBeVisible();

  await page.getByLabel("Change type").selectOption("revised");
  const revisedSales = page.getByRole("row", {
    name: /2025-02-01 sales.*Revised value/,
  });
  await expect(revisedSales).toContainText("RM 1,200");
  await expect(revisedSales).toContainText("RM 1,450");

  await page.getByLabel("Chart series", { exact: true }).selectOption("growth_mom");
  await expect(page.getByText("+0.5 percentage points")).toBeVisible();
  await page.getByLabel("Chart series", { exact: true }).selectOption("sales");
  await expect(
    page.getByText("Percent change undefined: earlier value is zero"),
  ).toBeVisible();

  const pageWidth = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(pageWidth).toBe(true);
});
