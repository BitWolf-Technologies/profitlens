import { test, expect } from "@playwright/test";
test("visitor investigates Atlas, approves expense, exports and navigates operations", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page
    .getByRole("button", { name: "Try live demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your business, in focus." }),
  ).toBeVisible({ timeout: 60000 });
  await page.getByText("Investigate project", { exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Atlas Commerce Replatform",
      exact: true,
    }),
  ).toBeVisible();
  const before = await page.evaluate(async () => {
    const me = await (await fetch("/api/auth/me")).json();
    const p = await (
      await fetch("/api/projects?q=Atlas&sort=contractedCents&order=desc")
    ).json();
    return { auth: me, project: p.items[0] };
  });
  await page
    .getByRole("button", { name: "Investigate time", exact: true })
    .click();
  await expect(
    page.getByText("Approved time drives direct labour cost.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: /snapshot/ }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Expenses", exact: true }).click();
  await page.getByRole("button", { name: "Add expense", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Expense description", { exact: false })
    .fill("Browser QA architecture review");
  await dialog
    .getByLabel("Fictional vendor", { exact: false })
    .fill("Fictional Wolf Advisory");
  await dialog.getByLabel("Amount (USD)", { exact: false }).fill("123.45");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).not.toBeVisible();
  await page
    .getByRole("textbox", { name: "Search expenses…" })
    .fill("Browser QA architecture review");
  await expect(
    page.getByRole("cell", { name: "$123.45", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Approve Browser QA architecture review" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(
    page.getByRole("cell", { name: "approved", exact: true }),
  ).toBeVisible();
  const after = await page.evaluate(
    async (id) => await (await fetch(`/api/projects/${id}`)).json(),
    before.project._id,
  );
  expect(after.project.grossProfitCents).toBe(
    before.project.grossProfitCents - 12345,
  );
  expect(after.project.expenseCents).toBe(before.project.expenseCents + 12345);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export report" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("NS-101-performance.csv");
  await page
    .getByRole("button", { name: "View fictional receipt" })
    .first()
    .click();
  await expect(
    page.getByText("FICTIONAL · NOT VALID FOR ACCOUNTING"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Tasks & milestones" }).click();
  await expect(
    page.getByRole("heading", { name: "Delivery plan" }),
  ).toBeVisible();
  // Browse every authorized module through a real page navigation.
  for (const [url, title] of [
    ["/resources", "People & capacity"],
    ["/timesheets", "Time, accounted for"],
    ["/expenses", "Every cost has a context"],
    ["/clients", "Client relationships"],
    ["/invoices", "Billing & collection"],
    ["/analytics", "Behind the numbers"],
    ["/alerts", "See the signals. Take action."],
    ["/audit", "A clear record of change"],
    ["/settings", "Built on clear foundations"],
  ]) {
    await page.goto(url);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
  }
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Your business, in focus." }),
  ).toBeVisible();
  await page.screenshot({
    path: `.demo/${testInfo.project.name}-overview.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.screenshot({
    path: `.demo/${testInfo.project.name}-dark.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Switch demo role" }).click();
  await page.getByRole("button", { name: /^Employee Assigned/ }).click();
  await expect(
    page.getByRole("heading", { name: "Time, accounted for" }),
  ).toBeVisible();
  await page.goto("/analytics");
  await expect(
    page.getByRole("heading", { name: "This view requires a different role" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
