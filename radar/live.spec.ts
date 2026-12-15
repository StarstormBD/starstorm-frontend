import { test, expect } from "@playwright/test";
test("spike promotion and update by ID", async ({ page }) => {
  let push: (data: string) => void = () => {};
  await page.routeWebSocket("**/api/ws", (ws) => {
    push = (data) => ws.send(data);
  });
  await page.goto("/");
  await expect(page.locator(".spikes .repo").first()).toBeVisible();
  const alert = {
    _id: "demo/repo|2025-03-12T23:00:00Z",
    start: "2025-03-12T23:00:00Z",
    repo: "demo/repo",
    peakScore: 9999,
    status: "active",
  };
  push(JSON.stringify({ type: "alert", data: alert }));
  await expect(page.locator(".spikes .repo").first()).toHaveText("demo/repo");
  push(JSON.stringify({ type: "alert", data: { ...alert, status: "closed" } }));
  await expect(page.locator(".spikes .repo").first()).not.toHaveText(
    "demo/repo",
  );
});
