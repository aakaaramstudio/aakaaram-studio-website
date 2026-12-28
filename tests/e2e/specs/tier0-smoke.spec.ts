import { expect, test } from '@playwright/test';
import {
  assertNoBrokenImages,
  assertNoHorizontalOverflow,
  attachConsoleGuard,
} from '../helpers/console-guard';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from '../helpers/db';

test.describe('Tier 0 — E2E Smoke Verification', () => {
  test('Home (/) renders hero, untouched 1:1 logo, images, and zero overflow or console errors', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/', { waitUntil: 'networkidle' });

    const heroH1 = page.locator('h1').first();
    await expect(heroH1).toBeVisible();
    await expect(heroH1).not.toHaveText('');

    const logos = page.locator('img[src="/assets/aakaaram-logo.png"]');
    const logoCount = await logos.count();
    expect(logoCount).toBeGreaterThanOrEqual(2);

    let checkedVisibleLogo = false;
    for (let i = 0; i < logoCount; i++) {
      const logo = logos.nth(i);
      if (!(await logo.isVisible())) {
        continue;
      }
      checkedVisibleLogo = true;
      const metrics = await logo.evaluate((el: HTMLImageElement) => {
        const rect = el.getBoundingClientRect();
        return {
          complete: el.complete,
          naturalWidth: el.naturalWidth,
          naturalHeight: el.naturalHeight,
          renderedWidth: rect.width,
          renderedHeight: rect.height,
        };
      });

      expect(metrics.complete).toBe(true);
      expect(metrics.naturalWidth).toBeGreaterThan(0);
      expect(metrics.naturalHeight).toBeGreaterThan(0);
      expect(metrics.renderedWidth).toBeGreaterThan(0);
      expect(metrics.renderedHeight).toBeGreaterThan(0);

      const naturalRatio = metrics.naturalWidth / metrics.naturalHeight;
      const renderedRatio = metrics.renderedWidth / metrics.renderedHeight;
      expect(Math.abs(renderedRatio - naturalRatio)).toBeLessThan(0.05);
    }
    expect(checkedVisibleLogo).toBe(true);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Home (/)');
  });

  test('Crawler assets (/robots.txt and /sitemap.xml) respond 200 with valid content', async ({
    request,
  }) => {
    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain('Disallow: /admin');

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapType = sitemapRes.headers()['content-type'] || '';
    expect(sitemapType.toLowerCase()).toContain('xml');
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('<urlset');
    expect(sitemapXml).toContain('/shop');
    expect(sitemapXml).toContain('/product/');
  });

  test('Shop (/shop) displays heading, seeded products, loaded images, and zero overflow or console errors', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/shop', { waitUntil: 'networkidle' });

    const heading = page.locator('h1').first();
    await expect(heading).toBeVisible();
    await expect(heading).toContainText('Shop All Creations');

    const productCards = page.locator('h3');
    await expect(productCards.first()).toBeVisible();
    expect(await productCards.count()).toBeGreaterThanOrEqual(1);

    await expect(page.getByText(/\d+\s+products?/)).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Shop (/shop)');
  });

  test('Account (/account) renders Sign In and Register UI cleanly with zero overflow or console errors', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/account', { waitUntil: 'networkidle' });

    await expect(page.locator('h1').first()).toContainText('Welcome Back');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();

    const registerTabBtn = page.getByRole('button', { name: 'Register', exact: true });
    await expect(registerTabBtn).toBeVisible();
    await registerTabBtn.click();

    await expect(page.locator('h1').first()).toContainText('Create Account');
    await expect(page.locator('input[type="tel"]')).toBeVisible();

    await assertNoHorizontalOverflow(page);
    guard.assertClean('Account (/account)');
  });

  test('Admin (/admin) renders sign-in form and signs in to Admin Dashboard cleanly', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/admin', { waitUntil: 'networkidle' });

    await expect(page.locator('h1').first()).toContainText('Administrator Sign In');
    await expect(page.locator('img[src="/assets/aakaaram-logo.png"]')).toBeVisible();

    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();

    await assertNoHorizontalOverflow(page);

    await emailInput.fill(ADMIN_EMAIL);
    await passwordInput.fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Enter Admin Dashboard' }).click();

    await expect(page.locator('h1').first()).toContainText('Overview', { timeout: 15_000 });
    await expect(page.getByText(ADMIN_EMAIL)).toBeVisible();
    await expect(page.getByText('Total Sales')).toBeVisible();
    await expect(page.getByText('Total Products')).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Admin (/admin)');
  });
});
