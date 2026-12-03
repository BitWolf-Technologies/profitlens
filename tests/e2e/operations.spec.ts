import { test, expect } from "@playwright/test";
test("visitor creates and collects an invoice, logs time and approves as manager", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Try live demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your business, in focus." }),
  ).toBeVisible({ timeout: 60000 });
  await page.goto("/invoices");
  await page
    .getByRole("button", { name: "Create invoice", exact: true })
    .click();
  let dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Invoice number", { exact: false })
    .fill("BROWSER-QA-1001");
  await dialog
    .getByLabel("Line item description", { exact: false })
    .fill("Fictional architecture workshop");
  await dialog.getByLabel("Unit price (USD)", { exact: false }).fill("250");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).not.toBeVisible();
  await page
    .getByRole("textbox", { name: "Search invoice number…" })
    .fill("BROWSER-QA-1001");
  await page.getByRole("button", { name: "Open invoice", exact: true }).click();
  await page
    .getByRole("button", { name: "Issue sample invoice", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Issue this sample invoice?" })
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Record simulated payment", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Record simulated payment", exact: true })
    .click();
  dialog = page.getByRole("dialog", { name: "Record a simulated payment" });
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole("dialog").getByText("paid", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Switch demo role" }).click();
  await page.getByRole("button", { name: /^Employee Assigned/ }).click();
  await expect(
    page.getByRole("heading", { name: "Time, accounted for" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log time", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Working time (minutes)", { exact: false })
    .fill("37");
  await dialog
    .getByLabel("Work description", { exact: false })
    .fill("Browser QA delivery review");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).not.toBeVisible();
  await page
    .getByRole("textbox", { name: "Search work descriptions…" })
    .fill("Browser QA delivery review");
  await expect(
    page.getByRole("cell", { name: "pending", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Switch demo role" }).click();
  await page
    .getByRole("button", { name: /^Project manager Project delivery/ })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Explore a different perspective" }),
  ).not.toBeVisible();
  await page.goto("/timesheets");
  await page
    .getByRole("textbox", { name: "Search work descriptions…" })
    .fill("Browser QA delivery review");
  await page
    .getByRole("button", { name: "Approve Browser QA delivery review" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(
    page.getByRole("cell", { name: "approved", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("cell", { name: /snapshot/ })).toBeVisible();
});
