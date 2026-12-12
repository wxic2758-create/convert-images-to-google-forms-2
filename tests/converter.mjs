// Run with a server already running: BASE_URL=http://localhost:3311 node tests/converter.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { inflateRawSync } from "node:zlib";

const base = new URL(process.env.BASE_URL || "http://localhost:3311");
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const questions = (page) => page.locator("#tool article");
const title = (page) => page.getByLabel("Form title", { exact: true });
const errors = [];

async function freshPage(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  // Never modify the system clipboard or open a native share sheet.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.lastCopy = text;
        },
      },
    });
    Object.defineProperty(navigator, "share", { value: undefined });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => errors.push(error.message));
  return page;
}

async function copy(page, name) {
  await page.evaluate(() => {
    window.lastCopy = null;
  });
  await button(page, name).click();
  await page.waitForFunction(() => Boolean(window.lastCopy));
  return page.evaluate(() => window.lastCopy);
}

async function download(page, name, suffix) {
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, name).click()]);
  assert.ok(file.suggestedFilename().endsWith(suffix));
  const chunks = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

async function checkDraft(page, expectedTitle, count) {
  await title(page).waitFor({ timeout: 60000 });
  assert.equal(await title(page).inputValue(), expectedTitle);
  assert.equal(await questions(page).count(), count);
}

async function checkFiles(page) {
  const input = page.locator('#tool input[type="file"]');
  await input.setInputFiles({ name: "test.txt", mimeType: "text/plain", buffer: Buffer.from("bad") });
  await page
    .getByRole("alert")
    .filter({ hasText: /supported file/i })
    .waitFor();
  await input.setInputFiles({ name: "bad.pdf", mimeType: "application/pdf", buffer: Buffer.from("broken") });
  await page
    .getByRole("alert")
    .filter({ hasText: /read this page/i })
    .waitFor();

  // Synthetic raster exercises browser decoding, local OCR and clipboard ingestion.
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 500;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    ctx.font = "34px Arial";
    [
      "Science Quiz",
      "1. Which planet is red?",
      "A. Earth",
      "B. Mars",
      "C. Venus",
      "2. What is a star?",
    ].forEach((line, index) => ctx.fillText(line, 20, index * 70 + 60));
    const png = await new Promise((resolve) => canvas.toBlob(resolve));
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File([png], "planet-photo.png", { type: "image/png" }));
    window.dispatchEvent(new ClipboardEvent("paste", { clipboardData }));
  });
  await checkDraft(page, "planet photo", 2);
  assert.match(await questions(page).first().locator("textarea").inputValue(), /planet.*red/i);
  assert.match(await questions(page).first().getByLabel("Option 2").inputValue(), /mars/i);
  await button(page, "Zoom in").click();
  await page
    .getByRole("dialog")
    .getByRole("img")
    .evaluate((img) => img.decode());
  await button(page.getByRole("dialog"), "Close").click();
  await button(page, "Start over").click();

  const fixture = await page.context().newPage();
  await fixture.setContent(`
    <p>1. What is gravity?</p><p>2. How does it affect the Moon?</p>
    <p style="break-before:page">3. What causes a solar eclipse?</p>`);
  const buffer = await fixture.pdf();
  await fixture.close();
  for (const selected of [1, 2]) {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      button(page, "Choose file").click(),
    ]);
    await chooser.setFiles({ name: "lesson.pdf", mimeType: "application/pdf", buffer });
    const picker = page.getByLabel("PDF page number");
    assert.equal(await picker.inputValue(), "1");
    if (selected === 2) await picker.fill("2");
    await button(page, "Read page").click();
    await checkDraft(page, "lesson", selected === 1 ? 2 : 1);
    await page.locator("#tool").getByText(`Page ${selected} of 2`).waitFor();
    const expected = selected === 1 ? "How does it affect the Moon?" : "What causes a solar eclipse?";
    assert.equal(await questions(page).last().locator("textarea").inputValue(), expected);
    await button(page, "Start over").click();
  }
  console.log("PASS file validation, pasted image OCR, preview and PDF page selection");
}

async function checkTeacher(page) {
  await page.getByRole("button", { name: /^Science quiz/i }).click();
  await checkDraft(page, "Science quiz", 3);
  const first = questions(page).first();
  const prompt = "Which planet is known as the Red Planet?";
  await title(page).fill("Space review");
  await first.locator("textarea").fill(prompt);
  await first.getByLabel("Option 2").fill("Earth");
  await button(page, "Export").click();
  await page
    .getByRole("alert")
    .filter({ hasText: /different options/i })
    .waitFor();
  await first.getByLabel("Option 2").fill("Mars");
  await button(first, "Correct answer 2").click();
  await first.getByRole("checkbox").check();
  await button(page, "Save draft").click();
  await button(page, "Saved locally").waitFor();

  await page.reload();
  await page.getByRole("link", { name: "My drafts" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Space review/ })
    .click();
  await checkDraft(page, "Space review", 3);
  assert.equal(await first.locator("textarea").inputValue(), prompt);
  assert.equal(await button(first, "Correct answer 2").getAttribute("aria-pressed"), "true");
  assert.ok(await first.getByRole("checkbox").isChecked());

  await button(page, "Preview").click();
  const preview = page.getByRole("dialog");
  await preview.getByLabel("Mars").check();
  await button(preview, "Check preview").click();
  await preview.getByText("1 / 1 correct", { exact: false }).waitFor();
  await button(preview, "Close").click();
  await button(page, "Export").click();
  const script = await copy(page, "Copy script");
  assert.match(script, /FormApp\.create\("Space review", false\)/);
  assert.match(script, /setIsQuiz\(true\)/);
  assert.match(script, /createChoice\("Mars", true\)/);
  assert.match(script, /setPoints\(1\)/);
  assert.equal(await download(page, "Script (.gs)", ".gs"), script);
  const csv = await download(page, "CSV", ".csv");
  assert.equal(csv.trim().split(/\r?\n/).length, 4);
  assert.ok(csv.includes(`"${prompt}","multiple_choice","true","Mars","Earth","Mars","Venus"`));
  console.log("PASS duplicate validation, local draft restore, graded Apps Script and CSV");

  await button(page, "Make a celebration card").click();
  const card = page.getByRole("link", { name: "Download card" });
  await card.waitFor();
  assert.match(await card.getAttribute("href"), /^data:image\/png;base64,/);
  await button(page, "Hide card").click();
  const invitation = await copy(page, "Copy invite");
  assert.ok(invitation.endsWith(base.origin + "/?via=teacher#examples"));
  assert.ok(!invitation.includes(prompt));
  await button(page, "Share a template").click();
  const share = new URL(await copy(page, "Copy link"));
  assert.equal(share.origin, base.origin);
  assert.equal(share.search, "");
  assert.ok(share.hash.startsWith("#template="));
  // Verify the payload itself, since a reader could simply ignore a leaked key.
  const token = share.hash.slice("#template=".length);
  const data = JSON.parse(inflateRawSync(Buffer.from(token, "base64url")).toString());
  assert.deepEqual(data, [
    "Space review",
    [
      [prompt, 1, true, ["Earth", "Mars", "Venus"]],
      ["What is a star?", 0, false, []],
      ["What keeps the Moon in orbit around Earth?", 1, false, ["Gravity", "Wind", "Light"]],
    ],
  ]);
  return share;
}

async function checkRecipient(page, share) {
  await page.goto(share.href);
  await checkDraft(page, "Space review", 3);
  assert.equal(new URL(page.url()).hash, "");
  assert.ok(await questions(page).first().getByRole("checkbox").isChecked());
  assert.equal(await page.locator('#tool [aria-pressed="true"]').count(), 0);
  assert.equal(
    await page.locator("#tool article input[type=text], #tool article input:not([type])").count(),
    6,
  );
  await button(page, "Export").click();
  const script = await copy(page, "Copy script");
  assert.doesNotMatch(script, /setIsQuiz|setPoints|createChoice/);
  assert.equal(script.match(/form\.add\w+Item\(/g)?.length, 3);
  await button(page.getByRole("dialog"), "Close").click();
  await page.goto(base.href + "#template=invalid");
  await page
    .getByRole("alert")
    .filter({ hasText: /invalid/i })
    .waitFor();
  console.log("PASS teacher invite, key-free template, mobile recipient and invalid link");
}

const browser = await chromium.launch();
try {
  const teacher = await freshPage(browser, 1366);
  await teacher.goto(base.href);
  await checkFiles(teacher);
  const share = await checkTeacher(teacher);
  await checkRecipient(await freshPage(browser, 390), share);
  assert.deepEqual(errors, [], "Uncaught page errors");
} finally {
  await browser.close();
}
