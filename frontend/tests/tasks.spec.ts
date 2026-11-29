import { test, expect } from "@playwright/test";

test.describe("Phase 3: Tasks and Deadline Management Flow", () => {
  const userEmail = `task_e2e_${Date.now()}@example.com`;
  const userPassword = "SecurePass123";

  test("register -> create task via quick-add -> toggle complete -> view filters", async ({
    page,
  }) => {
    // 1. Register & reach dashboard
    await page.goto("/register");
    await page.fill('input[type="email"]', userEmail);
    await page.fill('input[type="password"]', userPassword);
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL("/dashboard", { timeout: 10000 });
    await page.click('a[href="/dashboard/tasks"]');
    await expect(page).toHaveURL("/dashboard/tasks", { timeout: 10000 });
    await expect(page.locator("#tasks-section")).toContainText("Tasks & Deadlines");

    // 2. Use Quick-Add Bar
    const quickInput = page.locator('input[placeholder*="Natural language task"]');
    await expect(quickInput).toBeVisible();
    await quickInput.fill("Complete thesis bibliography #urgent est 60m");

    const draftBtn = page.locator('button:has-text("Draft Task")');
    await draftBtn.click();

    // 3. AI Draft Confirmation card appears (consent-first)
    await expect(page.locator("text=AI Draft Preview")).toBeVisible();
    const confirmBtn = page.locator('button:has-text("Confirm & Create Task")');
    await expect(confirmBtn).toBeVisible();
    await confirmBtn.click();

    // 4. Task appears in list
    await expect(page.locator("text=Complete thesis bibliography")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=urgent")).toBeVisible();

    // 5. Complete task
    const taskCheckbox = page.locator('input[type="checkbox"]').first();
    await taskCheckbox.click();

    // 6. Test view filter tabs
    await page.click('button:has-text("Today")');
    await expect(page.locator('button:has-text("Today")')).toHaveClass(/bg-primary/);

    await page.click('button:has-text("All")');
    await expect(page.locator("text=Complete thesis bibliography")).toBeVisible();

    // 7. Expand subtasks and add a subtask
    await page.click('button:has-text("Subtasks")');
    const subtaskInput = page.locator('input[placeholder="Add a subtask..."]');
    await expect(subtaskInput).toBeVisible();
    await subtaskInput.fill("Check MLA citations");
    await page.click('button:has-text("Add")');

    await expect(page.locator("text=Check MLA citations")).toBeVisible({ timeout: 5000 });
  });
});

