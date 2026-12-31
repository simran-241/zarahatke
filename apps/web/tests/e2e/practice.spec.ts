import { expect, test } from "@playwright/test";

test("practice picks a category, resumes and continues without a timer", async ({ page }) => {
  await page.goto("/khel");
  await page.locator('a[href="/practice"]').click();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("English").click();
  await page.getByRole("combobox").selectOption("cricket");
  await button("Start fresh").click();
  await expect(page.getByText("Cricket · 1 / 5")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(0);
  const prompt = page.locator("h2").first();
  const original = await prompt.innerText();
  await button("हिंदी").click();
  await expect(prompt).not.toHaveText(original);
  await button("English").click();
  await page.getByRole("textbox").fill("qqzzxx");
  await button("Check answer").click();
  await expect(page.getByText("No match in the answer bank")).toBeVisible();
  await page.reload();
  await expect(button("English")).toHaveAttribute("aria-pressed", "true");
  await button("Resume · 1").click();
  await expect(prompt).toHaveText(original);
  for (let i = 2; i <= 5; i++) {
    await button("Next question").click();
    await button("Skip").click();
  }
  await expect(button("Play again")).toBeVisible();
  await button("Play again").click();
  await button("Change category or length").click();
  await button("Unlimited").click();
  await button("Start fresh").click();
  for (let i = 1; i <= 5; i++) {
    await button("Skip").click();
    await button("Next question").click();
  }
  await expect(page.getByText("Cricket · 6 / ∞")).toBeVisible();
});
