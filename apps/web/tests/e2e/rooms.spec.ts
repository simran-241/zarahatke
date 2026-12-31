import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const bank = new Map<string, string>();
const folder = path.join(__dirname, "../../../../seed/questions");
for (const file of readdirSync(folder).filter(f => f.endsWith(".json"))) {
  for (const q of JSON.parse(readFileSync(path.join(folder,file),"utf8"))) bank.set(q.prompt_en,q.answers[0].canonical);
}
const button = (p: Page, name: string) => p.getByRole("button",{name,exact:true});

for (const mode of ["adda","muqabla","campus"]) {
  test("private match: "+mode,async ({browser,page})=>{
    const host = page;
    const guest = await browser.newPage({reducedMotion:"reduce"});
    try {
      await host.goto("/khel");
      await host.locator('a[href="/rooms/'+mode+'"]').click();
      await button(host,"English").click();
      await host.getByLabel("Nickname (optional)").fill("Ria");
      if(mode==="campus") await host.getByLabel("Campus or room name").fill("Lotus Hall");
      await button(host,"Create room").click();
      await expect(host.getByTestId("invite-code")).toBeVisible();
      await guest.goto(host.url());
      await button(guest,"English").click();
      await guest.getByLabel("Nickname (optional)").fill("Raj");
      await button(guest,"Join room").click();
      await expect(guest.getByTestId("invite-code")).toBeVisible();
      if(mode==="campus"){
        await host.getByRole("button",{name:/Mango/}).click();
        await guest.getByRole("button",{name:/Chilli/}).click();
      }
      await expect(button(guest,"Start match")).toHaveCount(0);
      await button(host,"Start match").click();
      for(let n=1;n<=10;n++){
        await expect(host.getByText(new RegExp("^"+n+"/10"))).toBeVisible();
        await expect(guest.getByText(new RegExp("^"+n+"/10"))).toBeVisible();
        const prompt = await host.locator("h2").first().innerText();
        await expect(guest.locator("h2").first()).toHaveText(prompt);
        const answer = bank.get(prompt.trim())!;
        await host.getByLabel("Your answer").fill(answer);
        await button(host,"Lock").click();
        await expect(host.getByText(/Locked. Waiting/)).toBeVisible();
        if(n===1){
          await host.reload();
          await expect(host.getByText(/Locked. Waiting/)).toBeVisible();
          await expect(guest.getByText(answer,{exact:true})).toHaveCount(0);
        }
        await guest.getByLabel("Your answer").fill("qqzzxxyy");
        await button(guest,"Lock").click();
        await expect(guest.getByText(/Unlisted/)).toBeVisible();
        await expect(host.getByText(/Unlisted/)).toBeVisible();
        if(n!==10) await button(host,"Next round").click();
      }
      for(const p of [host,guest]){
        await expect(p.getByRole("heading",{name:"Winner",exact:true})).toBeVisible();
        await expect(button(p,"New match")).toBeVisible();
      }
      await button(host,"New match").click();
      await expect(button(host,"Create room")).toBeVisible();
    } finally { await guest.close(); }
  });
}
