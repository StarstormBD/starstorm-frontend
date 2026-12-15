import { test, expect } from "@playwright/test";
test("real data and navigation across desktop and mobile", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [path, title] of Object.entries({
    "/": "Spiking repositories",
    "/alerts": "Alert details",
    "/repositories": "Top 100",
    "/repositories/openai/openai-agents-python": "Repository overview",
    "/insights": "Peak hours",
    "/accuracy": "HyperLogLog",
    "/collections": "Read only",
    "/pipeline": "Event flow",
    "/map": "Similarity map",
  })) {
    await page.goto(path);
    await expect(page.locator("main")).toContainText(title, { timeout: 15000 });
    if (path === "/") {
      await expect(page.getByText("Connected", { exact: true })).toBeVisible();
      await expect(page.locator(".spikes svg.spark").first()).toBeAttached();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: "checks/desktop.png" });
      await page.getByText("Playback", { exact: true }).click();
      await page.getByRole("button", { name: "Pause" }).click();
      await page.getByRole("button", { name: "Exit playback" }).click();
    }
    if (path === "/collections") {
      await expect(page.locator("pre").first()).toBeVisible();
    }
    if (path === "/accuracy") {
      await page.getByRole("button", { name: "LSH" }).click();
      await expect(page.locator("table")).toContainText("16 × 8");
    }
    if (path === "/map")
      await expect(page.locator("canvas").first()).toBeVisible({
        timeout: 20000,
      });
    for (const width of [1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      if (width === 390 && path === "/")
        await page.screenshot({ path: "checks/mobile.png", fullPage: true });
      expect
        .soft(
          await page.evaluate(() => document.documentElement.scrollWidth),
          path + " at " + width,
        )
        .toBeLessThanOrEqual(width + 1);
    }
    await page.setViewportSize({ width: 1440, height: 940 });
  }
  expect(errors).toEqual([]);
});
