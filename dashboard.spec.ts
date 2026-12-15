import { test, expect } from "@playwright/test";
test("real API, stored playback, semantic search and navigation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("https://github.com/**", (route) => route.abort());
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
  await expect(page.locator(".ranking .repo").first()).toBeVisible();
  await expect(page.locator(".metrics strong").nth(1)).not.toHaveText("—");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  await page.getByLabel("Menu", { exact: true }).click();
  await expect(page.locator("nav")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.getByRole("button", { name: "Play history" }).click();
  await expect(page.locator(".ranking .repo").first()).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Return to latest" }).click();
  await page.locator(".ranking .repo").first().click();
  await expect(page.getByText("Attention per active window")).toBeVisible();
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 920 });
    expect
      .soft(await page.evaluate(() => document.body.scrollWidth))
      .toBeLessThanOrEqual(width);
  }
  for (const [path, selector] of [
    ["/alerts", ".detail .facts"],
    ["/repos", "tbody .repo"],
    ["/insights", "progress"],
    ["/accuracy", "details summary"],
    ["/map", ".map canvas"],
    ["/collections", "pre"],
    ["/pipeline", ".chart canvas"],
  ]) {
    await page.locator('nav a[href="' + path + '"]').click();
    await page.waitForURL("**" + path);
    await expect(page.locator(selector).first()).toBeVisible();

    if (path === "/accuracy") {
      await page.getByText("LSH", { exact: true }).click();
      await expect(page.locator("tbody tr")).toHaveCount(3);
      await page.getByLabel("Corpus size").selectOption("20000");
      await expect(page.locator("tbody tr")).toHaveCount(3);
    }
    for (const width of [390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 910 });
      expect
        .soft(
          await page.evaluate(() => document.body.scrollWidth),
          path + " " + width,
        )
        .toBeLessThanOrEqual(width);
    }
  }
  await page.goto("/repos?q=audio&mode=semantic", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.locator(".repo").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("new socket alert and reranked window without a reload", async ({
  page,
}) => {
  let pushed = false;
  const spike = {
    _id: "demo/new|2025-03-12T00:00:00Z",
    repo: "demo/new",
    status: "active",
    start: "2025-03-12T00:00:00Z",
    peakScore: 23,
  };
  await page.route("https://github.com/**", (r) => r.abort());
  await page.route("**/api/alerts?*", (r) =>
    r.fulfill({ json: { total: +pushed, items: pushed ? [spike] : [] } }),
  );
  await page.route("**/api/playback", (r) =>
    r.fulfill({
      json: [
        {
          windowStart: spike.start,
          totalEvents: 50,
          top10Exact: [
            { repo: pushed ? "demo/new" : "demo/old", attention: 23 },
          ],
        },
      ],
    }),
  );
  let send = () => {};
  await page.routeWebSocket("**/api/ws", (ws) => {
    ws.send(JSON.stringify({ type: "ready" }));
    send = () => {
      pushed = true;
      ws.send(JSON.stringify({ type: "alert", data: spike }));
      ws.send(
        JSON.stringify({ type: "window", data: { window: spike.start } }),
      );
    };
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const top = page.locator(".ranking .repo").first();
  await expect(top).toHaveText(/demo\/old/);
  send();
  await expect(page.locator(".toast")).toContainText("demo/new");
  await expect(top).toHaveText(/demo\/new/);
  await expect(page.locator(".feed a")).toHaveCount(1);
});
