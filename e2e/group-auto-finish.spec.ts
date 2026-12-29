import { expect, test } from "@playwright/test";

const ADMIN_EMAIL=process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD=process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG=`${process.env.E2E_SLUG_71 ?? "release71-control"}-desktop`;

test("group clock setting defaults off, persists and can be disabled again",async({page})=>{
  test.setTimeout(120_000);
  expect(process.env.INBOX_SQL_CI).toBe("1");
  await page.goto("/admin/login");
  await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/passwort/i).fill(ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL(u=>u.pathname.startsWith("/admin")&&u.pathname!=="/admin/login"),
    page.getByRole("button",{name:/anmelden|login/i}).click(),
  ]);
  await page.goto(`/admin/turniere/${SLUG}/steuerung`);
  const panel=page.locator('[data-group-auto-finish="true"]');
  const toggle=panel.locator('[data-group-auto-finish-toggle="true"]');
  await expect(toggle).toHaveAttribute("aria-pressed","false",{timeout:20_000});
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed","true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed","false");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed","false");
});
