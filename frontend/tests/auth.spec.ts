import { test, expect } from "@playwright/test";

test.describe("Authentication E2E Flow", () => {
  const uniqueEmail = `testuser_${Date.now()}@example.com`;
  const validPassword = "SecurePass123";

  test("register -> dashboard -> reload stays signed in -> logout -> protected route redirect", async ({
    page,
  }) => {
    page.on("console", (msg) => console.log("BROWSER LOG:", msg.type(), msg.text()));
    page.on("pageerror", (err) => console.log("BROWSER ERROR:", err.message));
    page.on("response", (res) => {
      if (res.status() >= 400) {
        console.log("NETWORK ERROR:", res.status(), res.url());
      }
    });

    // 1. Visit Register page
    await page.goto("/register");
    await expect(page.locator("h1")).toContainText("Create your account");

    // 2. Register
    await page.fill('input[type="email"]', uniqueEmail);
    await page.fill('input[type="password"]', validPassword);

    // Verify all password rule indicators show passed
    await expect(page.locator("text=At least 8 characters")).toBeVisible();
    await expect(page.locator("text=One uppercase letter")).toBeVisible();

    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    // 3. Should land on dashboard
    await expect(page).toHaveURL("/dashboard", { timeout: 10000 });
    await expect(page.locator("h1")).toContainText(/Good (Morning|Afternoon|Evening|Day)/);
    await expect(page.locator("text=" + uniqueEmail)).toBeVisible();

    // 4. Reload page — verifies persistent HttpOnly cookie & AuthProvider init
    await page.reload();
    await expect(page).toHaveURL("/dashboard");
    await expect(page.locator("text=" + uniqueEmail)).toBeVisible();

    // 5. Click Sign out
    await page.click('button[title="Sign out"]');
    await expect(page).toHaveURL("/login", { timeout: 10000 });
    await expect(page.locator("h1")).toContainText("Welcome back");

    // 6. Attempt direct navigation to protected /dashboard
    await page.goto("/dashboard");
    // Should be redirected back to /login
    await expect(page).toHaveURL("/login", { timeout: 10000 });
  });
});
