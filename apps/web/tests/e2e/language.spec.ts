import { expect, test } from "@playwright/test";

test("English survives onboarding, language cycling and reload", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByText("Background music", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/how-to-play");
  await expect(page.getByText("Rarity ladder")).toBeVisible();
  await page.goto("/welcome?next=/play");
  await page.getByRole("button", { name: "Show me" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Enter", exact: true }).click();
  for (const name of ["Thoda Ishara", "Ruko Zara", "Double Dhamaka"]) {
    await page.getByRole("button", { name: new RegExp(name) }).click();
  }
  await page.getByRole("button", { name: "Start the show!" }).click();
  const prompt = page.locator("h1[lang]");
  await expect(prompt).toHaveAttribute("lang", "en-IN");
  const original = await prompt.innerText();
  for (const lang of ["hi", "hi-Latn", "en-IN"]) {
    const saved = page.waitForResponse(r => r.url().endsWith("/api/me") && r.request().method() === "PATCH" && r.ok());
    await page.getByRole("button", { name: /Change language|Bhasha badlo/ }).click();
    await saved;
    await expect(prompt).toHaveAttribute("lang", lang);
    if (lang !== "en-IN") await expect(prompt).not.toHaveText(original);
  }
  await page.reload();
  await expect(prompt).toHaveText(original);
  await expect(page.getByText("Question 1 / 10")).toBeVisible();
  await expect(page.getByText("Read now. The timer starts soon.")).toBeHidden({ timeout: 8000 });
  await page.getByPlaceholder("Type a rare answer").fill("qqzzxxyy");
  await page.getByRole("button", { name: "Lock", exact: true }).click();
  await expect(page.getByText("Next question")).toBeVisible({ timeout: 12000 });
  await expect(page.getByText(/This answer is under review/)).toBeVisible();
});
