// Run after npm run build using the local Worker with production assets.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const base = process.env.BASE_URL || "http://127.0.0.1:3322";
const { routes } = JSON.parse(await readFile("lib/site-config.json", "utf8"));
const sitemap = await readFile("dist/sitemap.xml", "utf8");
const llms = await readFile("dist/llms.txt", "utf8");
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext()).newPage();
  page.setDefaultTimeout(8000);
  for (const route of routes) {
    const response = await page.goto(new URL(route.path, base).href);
    assert.equal(response.status(), 200);
    const url = await page.locator("link[rel=canonical]").getAttribute("href");
    assert.equal(new URL(url).pathname, route.path);
    assert.equal(await page.locator("h1").count(), 1);
    assert.equal(
      await page.locator("meta[name=robots]").getAttribute("content"),
      route.index ? "index, follow" : "noindex, follow",
    );
    assert.equal(sitemap.includes("<loc>" + url + "</loc>"), route.index);
    assert.equal(llms.includes("](" + url + ")"), route.index);
    const graph = JSON.parse(await page.locator('[type="application/ld+json"]').textContent())["@graph"];
    assert.ok(!JSON.stringify(graph).includes("site.example"));
    if (route.path === "/") {
      const faq = graph.find((node) => node["@type"] === "FAQPage");
      assert.deepEqual(
        faq.mainEntity.map((item) => item.acceptedAnswer.text),
        await page.locator(".faq-answer").allTextContents(),
      );
    }
    const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    assert.deepEqual(
      audit.violations.map((v) => v.id),
      [],
      route.path,
    );
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    console.log("PASS", route.path, "metadata, accessibility and responsive widths");
  }
  await page.goto(new URL("/worksheet-to-google-forms-quiz/", base).href);
  await page.getByRole("link", { name: "Open the science quiz" }).click();
  await page.locator("[data-question]").first().getByLabel("Correct answer 2").click();
  await page.locator("[data-question]").last().getByLabel("Correct answer 1").click();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Mars").check();
  await dialog.getByLabel("Gravity").check();
  await dialog.getByText("Check preview").click();
  await dialog.getByText("2 / 2 correct").waitFor();
  await dialog.getByLabel("Venus").check();
  await dialog.getByText("Check preview").click();
  await dialog.getByText("1 / 2 correct").waitFor();
  console.log("PASS guide example and scores");
} finally {
  await browser.close();
}
