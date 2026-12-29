import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

interface Bank { prompt_hinglish: string; answers: { canonical: string; seed_weight: number }[] }
const folder = path.join(__dirname, "../../../../seed/questions");
const bank = new Map(readdirSync(folder).filter((f) => f.endsWith(".json"))
  .flatMap((f) => JSON.parse(readFileSync(path.join(folder, f), "utf8")) as Bank[]).map((q) => [q.prompt_hinglish, q]));

const input = (page: Page) => page.getByPlaceholder("Kuch hatke likho");
const known = async (page: Page) => bank.get((await page.locator("h1").last().innerText()).trim())!;

async function start(page: Page, lifelines = ["Thoda Ishara", "Ruko Zara", "Double Dhamaka"]) {
  await page.goto("/play");
  for (const name of lifelines) await page.getByRole("button", { name: new RegExp(name) }).click();
  await page.getByRole("button", { name: "Parda uthao!" }).click();
  await expect(page.getByText("Sawaal 1 / 10")).toBeVisible({ timeout: 20_000 });
}
async function reply(page: Page, text: string) {
  await expect(input(page)).toBeEnabled();
  await expect(page.getByText("ghadi chalne wali hai")).toBeHidden({ timeout: 8000 });
  await input(page).fill(text);
  await page.getByRole("button", { name: "Lock" }).click();
}

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("the whole daily challenge, from curtain to ticket", async ({ page }) => {
    const given: string[] = [];
    await start(page);
    for (let n = 1; n <= 10; n++) {
      await expect(page.getByText(`Sawaal ${n} / 10`)).toBeVisible({ timeout: 15_000 });
      const q = await known(page);
      if (n === 2) {
        await expect(page.getByRole("button", { name: "Double Dhamaka" })).toBeEnabled({ timeout: 8000 });
        await page.getByRole("button", { name: "Double Dhamaka" }).click();
        await page.getByRole("button", { name: "Haan, use karo" }).click();
        await expect(page.getByText("Double chalu hai")).toBeVisible();
      }
      const text = n === 4 ? "qqzzxxyy" : n === 2 ? q.answers.at(-1)!.canonical : q.answers[0].canonical;
      if (n !== 4) given.push(text);
      await reply(page, text);
      if (n === 2) await expect(page.getByText("2,000 × 2")).toBeVisible({ timeout: 10_000 });
      if (n === 4) await expect(page.getByRole("heading", { name: "Jaanch mein" })).toBeVisible({ timeout: 10_000 });
      await page.getByRole("button", { name: /Agla sawaal|Checkpoint paar|Result dekho/ }).click({ timeout: 15_000 });
      if (n === 3 || n === 7) await page.getByRole("button", { name: "Aage badho" }).click();
    }
    await expect(page).toHaveURL(/\/results\//);
    const ticket = page.getByRole("article", { name: /Scorecard/ });
    await expect(ticket).toBeVisible();
    await expect(ticket).toContainText("Abhi tay nahi");
    await expect(page.getByText("Percentile 30 khiladiyon ke baad dikhega")).toBeVisible();
    for (const text of given) await expect(ticket).not.toContainText(text);
    for (const [name, size] of [["Instagram Story", [1080, 1920]], ["WhatsApp ticket", [1080, 1080]]] as const) {
      const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
      const png = readFileSync((await download.path())!);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(size);
    }
    await page.goto("/play");
    await expect(page).toHaveURL(/\/results\//);
  });

  test("a reload keeps the question and the clock; quitting keeps the points", async ({ page }) => {
    await start(page);
    const q = await known(page);
    await reply(page, q.answers[0].canonical);
    await page.route("**/api/sessions/*/next", (r) => r.fulfill({ status: 503, json: { code: "question_gone", message: "Thodi der mein phir try karo." } }));
    await page.getByRole("button", { name: "Agla sawaal" }).click({ timeout: 15_000 });
    await expect(page.getByRole("alert").filter({ hasText: "phir try karo" })).toBeVisible();
    await page.unroute("**/api/sessions/*/next");
    await page.getByRole("button", { name: "Agla sawaal" }).click();
    await expect(page.getByText("Sawaal 2 / 10")).toBeVisible();
    await expect(input(page)).toBeVisible();
    const prompt = await page.locator("h1").last().innerText();
    await page.waitForTimeout(4000);
    await page.reload();
    await expect(page.locator("h1").last()).toHaveText(prompt);
    expect(parseInt(await page.getByRole("timer").innerText())).toBeLessThan(30);
    const score = await page.locator("header p").first().innerText();
    await page.getByRole("button", { name: "Game se bahar jao" }).click();
    await page.getByRole("button", { name: "Game khatam karo" }).click();
    await expect(page.getByRole("article", { name: `Scorecard: ${score.replace(/\D/g, "")} points`, exact: false })).toBeVisible();
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`no serious accessibility problems, ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      for (const url of ["/", "/khel", "/welcome", "/play", "/leaderboard", "/profile", "/settings", "/how-to-play"]) {
        await page.goto(url);
        await page.waitForTimeout(1200);
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
        const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${url} ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`);
        expect.soft(bad).toEqual([]);
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${url} scrolls sideways`).toBeLessThanOrEqual(0);
      }
    });
  }
});

test("the 3D stage draws without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await start(page);
  await expect(page.locator("canvas")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Sawaal 1 / 10")).toBeVisible({ timeout: 20_000 });
  expect(errors).toEqual([]);
});
