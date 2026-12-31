import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

test("solo show resumes, celebrates and replays independently", async ({ page }) => {
  const bank = new Map<string, string>();
  const folder = path.join(__dirname, "../../../../seed/questions");
  for (const file of readdirSync(folder).filter(f => f.endsWith(".json"))) {
    for (const q of JSON.parse(readFileSync(path.join(folder, file), "utf8"))) bank.set(q.prompt_en, q.answers.reduce((a: {seed_weight:number}, b: {seed_weight:number}) => a.seed_weight < b.seed_weight ? a : b).canonical);
  }
  await page.goto("/settings");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByText("Background music", { exact: true })).toBeVisible();
  await page.goto("/khel");
  await page.locator('a[href="/gameshow"]').click();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(button("Start show")).toBeVisible();
  await button("Start show").click();
  const prompt = page.locator("h1[lang]");
  await expect(prompt).toBeVisible();
  const first = await prompt.innerText();
  await page.reload();
  await button("Resume show").click();
  await expect(prompt).toHaveText(first);
  for (let n = 1; n <= 10; n++) {
    await expect(page.getByText(`Question ${n} / 10`)).toBeVisible();
    await expect(page.locator("#answer")).toBeEnabled({ timeout: 8000 });
    if (n === 1) {
      await button("Thoda Ishara").click();
      await button("Use lifeline").click();
      await expect(page.getByRole("button", { name: /Thoda Ishara/ })).toBeDisabled();
    }
    await expect(page.getByRole("status").filter({hasText:"Target"})).toBeVisible();
    const answer = bank.get((await prompt.innerText()).trim())!;
    await page.locator("#answer").fill(answer);
    await button("Lock").click();
    const checkpoint = n === 3 || n === 7;
    await button(checkpoint ? "Checkpoint reached!" : n === 10 ? "See results" : "Next question").click();
    if (checkpoint) await button("Continue").click();
  }
  await expect(page.getByText("Shows finished · 1")).toBeVisible();
  await expect(page.getByText("Gold ticket", { exact: true }).first()).toBeVisible();
  await button("Play again").click();
  await expect(page.getByText("Question 1 / 10")).toBeVisible();
});
