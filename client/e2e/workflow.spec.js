import { test, expect } from '@playwright/test';

test.describe('BriefReady complete user workflow', () => {
  test('paste → analyse → inspect evidence → edit → answer question → updated checklist → copy → export', async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Screen 1 check
    await expect(page.getByRole('heading', { name: /Turn unclear requests into clear project briefs/i })).toBeVisible();
    await page.screenshot({ path: 'test-results/screen1-desktop.png', fullPage: true });

    // Paste Bakery request
    const input = page.locator('#request-editor');
    await input.fill(
      'Build a bakery website with a cake gallery and contact form. I will provide photos. No online payments. Launch by 15 January 2027.',
    );
    await page.getByRole('button', { name: /Analyse Request/i }).click();

    // Screen 2 Workspace (allow headroom for live Gemini 2.5 Flash response)
    await expect(page.getByRole('heading', { name: 'Original client request' })).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/Confirmed/i).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/screen2-review-desktop.png', fullPage: false });

    // Inspect interactive evidence highlight
    const firstMark = page.locator('mark.evidence-mark').first();
    await expect(firstMark).toBeVisible();
    await firstMark.click();
    await expect(page.getByRole('region', { name: /Selected evidence explanation/i })).toBeVisible();

    // Check Deliverables tab & ensure exclusion is separate
    await page.getByRole('tab', { name: /Deliverables/i }).click();
    await expect(page.getByText(/cake gallery/i).first()).toBeVisible();
    await expect(page.getByText(/contact form/i).first()).toBeVisible();
    await expect(page.getByText(/Explicitly excluded from scope/i)).toBeVisible();
    await page.screenshot({ path: 'test-results/screen2-deliverables-desktop.png', fullPage: false });

    // Edit: Move one confirmed deliverable to unclear and confirm it leaves confirmed checklist
    const demoteButtons = page.getByRole('button', { name: /Move to unclear/i });
    const countBefore = await demoteButtons.count();
    await demoteButtons.last().click();
    await expect(demoteButtons).toHaveCount(countBefore - 1);

    // Answer a client question
    await page.getByRole('tab', { name: /Client Questions/i }).click();
    const firstAnswer = page.getByLabel('Answer for question 1');
    await firstAnswer.fill('Home, Gallery, About, and Contact pages');
    await page.getByRole('button', { name: /Mark as resolved/i }).first().click();
    await expect(page.getByText(/Confirmed answer: Home, Gallery, About, and Contact pages/i)).toBeVisible();
    await page.screenshot({ path: 'test-results/screen2-questions-desktop.png', fullPage: false });

    // Check Project Brief tab reflects the resolved answer across synced sections
    await page.getByRole('tab', { name: /Project Brief/i }).click();
    await expect(page.getByText(/Home, Gallery, About, and Contact pages/i).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/screen2-brief-desktop.png', fullPage: false });

    // Copy action
    await page.getByRole('button', { name: /Copy complete brief/i }).click();
    await expect(page.getByText(/Complete project brief copied/i)).toBeVisible();

    // Export Markdown & PDF downloads
    const mdDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download Markdown/i }).click();
    const mdDownload = await mdDownloadPromise;
    expect(mdDownload.suggestedFilename()).toMatch(/\.md$/);

    const pdfDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'PDF' }).click();
    const pdfDownload = await pdfDownloadPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/);

    // Check no horizontal overflow on desktop
    const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(desktopOverflow).toBe(false);
  });

  test('responsive mobile layout with accessible original-request drawer', async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.screenshot({ path: 'test-results/screen1-mobile.png', fullPage: true });

    await page.getByRole('button', { name: /College canteen application/i }).click();
    await page.getByRole('button', { name: /Analyse Request/i }).click();
    await expect(page.getByRole('button', { name: /View original client request/i })).toBeVisible({ timeout: 30000 });
    await page.screenshot({ path: 'test-results/screen2-mobile.png', fullPage: false });

    // Open mobile drawer
    await page.getByRole('button', { name: /View original client request/i }).click();
    await expect(page.getByRole('dialog', { name: /Original client request drawer/i })).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/screen2-mobile-drawer.png', fullPage: false });

    // Ensure no horizontal overflow on mobile
    await page.getByRole('button', { name: /Close original request drawer/i }).click();
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(mobileOverflow).toBe(false);
  });
});
