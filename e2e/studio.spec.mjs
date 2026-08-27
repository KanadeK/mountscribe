import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

async function clickCanvas(canvas, x, y) {
  await canvas.scrollIntoViewIfNeeded();
  const bounds = await canvas.boundingBox();
  await canvas.page().mouse.click(
    bounds.x + (x / 960) * bounds.width,
    bounds.y + (y / 640) * bounds.height,
  );
}

test("annotates a perspective photo and downloads reproducible project and SVG files", async ({ page }) => {
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Load synthetic demo" }).click();
  await expect(page.getByRole("status")).toContainText("Loaded 960 × 640");

  const canvas = page.locator("#annotation-canvas");
  for (const [x, y] of [[160, 90], [760, 120], [820, 560], [120, 520]]) {
    await clickCanvas(canvas, x, y);
  }

  for (const hole of [
    { id: "upper-left", diameter: "5", point: [280, 240] },
    { id: "upper-right", diameter: "5", point: [650, 260] },
    { id: "lower", diameter: "6", point: [560, 430] },
  ]) {
    await page.getByLabel("ID", { exact: true }).fill(hole.id);
    await page.getByLabel("Diameter").fill(hole.diameter);
    await clickCanvas(canvas, ...hole.point);
  }

  const generate = page.getByRole("button", { name: "Generate project & SVG" });
  await expect(generate).toBeEnabled();
  await generate.click();
  await expect(page.getByRole("heading", { name: "Wall-view template ready" })).toBeVisible();
  await expect(page.locator("#result-summary")).toContainText("3 holes");
  await expect(page.locator("#result-summary")).toContainText("wall view mirrored");

  const projectDownloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download project JSON" }).click();
  const projectDownload = await projectDownloadPromise;
  expect(projectDownload.suggestedFilename()).toBe("workshop-router-backplate.mountscribe.json");
  const projectPath = await projectDownload.path();
  const project = JSON.parse(await readFile(projectPath, "utf8"));
  expect(project.format_version).toBe(1);
  expect(project.holes.map((hole) => hole.id)).toEqual(["upper-left", "upper-right", "lower"]);
  expect(project.template.mirror_for_wall).toBe(true);
  expect(project.reference.corners_px[0][0]).toBeCloseTo(160, 0);

  const svgDownloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download true-size SVG" }).click();
  const svgDownload = await svgDownloadPromise;
  const svgPath = await svgDownload.path();
  const svg = await readFile(svgPath, "utf8");
  expect(svg).toContain("WALL VIEW");
  expect(svg).toContain("100 mm print check");
  expect(consoleErrors).toEqual([]);
});
test("supports keyboard point placement and a narrow viewport without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Load synthetic demo" }).click();
  await expect(page.getByRole("status")).toContainText("Loaded 960 × 640");

  const canvas = page.locator("#annotation-canvas");
  for (const [x, y] of [[160, 90], [760, 120], [820, 560], [120, 520]]) {
    await clickCanvas(canvas, x, y);
  }
  await page.getByLabel("ID", { exact: true }).fill("keyboard-hole");
  await canvas.focus();
  for (let index = 0; index < 18; index += 1) {
    await page.keyboard.press("Shift+ArrowRight");
  }
  for (let index = 0; index < 15; index += 1) {
    await page.keyboard.press("Shift+ArrowUp");
  }
  await page.keyboard.press("Enter");

  await expect(page.locator("#hole-list")).toContainText("keyboard-hole");
  await expect(page.getByRole("button", { name: "Generate project & SVG" })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole("button", { name: "Reset marks" }).click();
  await expect(page.locator("#hole-list")).toBeEmpty();
  await expect(page.getByRole("button", { name: "Generate project & SVG" })).toBeDisabled();
});

test("rejects oversized decoded images before allocating the annotation canvas", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Mounting-face photo").setInputFiles({
    name: "oversized.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="20000" height="2"/>'),
  });

  await expect(page.getByRole("status")).toContainText("16,384 px per side");
  await expect(page.locator("#canvas-empty")).toBeVisible();
  await expect(page.locator("#annotation-canvas")).toHaveAttribute("width", "960");
});
