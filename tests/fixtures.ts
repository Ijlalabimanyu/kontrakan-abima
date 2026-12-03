import { test as base, expect, type Page } from "@playwright/test";

type Fixtures = {
  loginPage: Page;
};

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, providePage) => {
    await page.goto("/login");
    await providePage(page);
  },
});

export { expect };
