import { test, expect } from "../fixtures";

test.describe("Login", () => {
  test("shows the login form", async ({ loginPage }) => {
    await expect(loginPage.getByPlaceholder("Email")).toBeVisible();
    await expect(loginPage.getByPlaceholder("Password")).toBeVisible();
    await expect(loginPage.getByRole("button", { name: "Login" })).toBeVisible();
  });

  test("requires an email and password", async ({ loginPage }) => {
    await expect(loginPage.getByPlaceholder("Email")).toHaveAttribute(
      "required",
      "",
    );
    await expect(loginPage.getByPlaceholder("Password")).toHaveAttribute(
      "required",
      "",
    );
  });
});
