import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type TestInfo } from '@playwright/test';
import { E2EApiClient } from '../helpers/api';
import {
  assertNoBrokenImages,
  assertNoHorizontalOverflow,
  attachConsoleGuard,
} from '../helpers/console-guard';
import { resetDatabase } from '../helpers/db';
import { generateSampleFiles } from '../helpers/sample-files';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const E2E_TMP_FIXTURES_DIR = path.resolve(__dirname, '..', '.tmp', 'fixtures');

function skipNonDesktopApi(testInfo: TestInfo): void {
  test.skip(
    testInfo.project.name !== 'desktop-chromium',
    'API/HTTP boundary & negative test executes once on desktop-chromium'
  );
}

// ============================================================================
// F1 — Brand Logo (aakaaram-logo.png), Imagery & Warm Ivory Theme (5 tests)
// ============================================================================
test.describe('Tier 2 — F1: Brand Logo, Imagery & Warm Ivory Theme (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    const title = testInfo.title;
    if (title.includes('[API]') || title.includes('[HTTP]')) {
      skipNonDesktopApi(testInfo);
    } else if (title.includes('[Mobile]')) {
      test.skip(testInfo.project.name !== 'mobile-chromium', 'Mobile-drawer boundary runs on mobile-chromium');
    }
    resetDatabase();
  });

  test('F1-01 [HTTP]: Missing asset paths return real 404 instead of SPA HTML fallback', async ({
    request,
  }) => {
    const missingPaths = [
      '/assets/images/does-not-exist-e2e.jpg',
      '/assets/missing-brand-logo.png',
      '/assets/images/missing-render.webp',
    ];

    for (const assetPath of missingPaths) {
      const res = await request.get(assetPath);
      expect(res.status(), `Expected 404 for ${assetPath}`).toBe(404);
    }
  });

  test('F1-02 [UI]: Unknown storefront route falls back gracefully with Warm Ivory theme and zero errors', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/non-existent-studio-route-e2e', { waitUntil: 'networkidle' });

    await expect(page.locator('h1').first()).toBeVisible();
    const bgColor = await page.evaluate(() => window.getComputedStyle(document.body).backgroundColor);
    expect(bgColor).toBe('rgb(250, 247, 242)'); // #FAF7F2 Warm Ivory

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Unknown storefront route fallback');
  });

  test('F1-03 [UI][Mobile]: Mobile navigation drawer logo renders untouched 1:1 aspect ratio without clipping', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/', { waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    const drawerLogo = page
      .locator('div.fixed.inset-0 img[src="/assets/aakaaram-logo.png"][alt="Aakaaram Studio"]')
      .first();
    await expect(drawerLogo).toBeVisible();

    const metrics = await drawerLogo.evaluate((el: HTMLImageElement) => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return {
        complete: el.complete,
        naturalWidth: el.naturalWidth,
        naturalHeight: el.naturalHeight,
        renderedWidth: rect.width,
        renderedHeight: rect.height,
        objectFit: style.objectFit,
      };
    });

    expect(metrics.complete).toBe(true);
    expect(metrics.naturalWidth).toBeGreaterThan(0);
    expect(metrics.naturalHeight).toBeGreaterThan(0);
    expect(metrics.objectFit).toBe('contain');
    const naturalRatio = metrics.naturalWidth / metrics.naturalHeight;
    const renderedRatio = metrics.renderedWidth / metrics.renderedHeight;
    expect(Math.abs(renderedRatio - naturalRatio)).toBeLessThan(0.05);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Mobile drawer logo');
  });

  test('F1-04 [UI]: Header & Footer brand logos stay undistorted (object-contain) across routes', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    for (const route of ['/', '/about', '/contact']) {
      await page.goto(route, { waitUntil: 'networkidle' });
      const logos = page.locator('img[src="/assets/aakaaram-logo.png"]');
      const count = await logos.count();
      expect(count).toBeGreaterThanOrEqual(2);

      for (let i = 0; i < count; i++) {
        const logo = logos.nth(i);
        if (!(await logo.isVisible())) continue;
        const m = await logo.evaluate((el: HTMLImageElement) => {
          const r = el.getBoundingClientRect();
          return {
            nw: el.naturalWidth,
            nh: el.naturalHeight,
            rw: r.width,
            rh: r.height,
            fit: window.getComputedStyle(el).objectFit,
          };
        });
        expect(m.fit).toBe('contain');
        expect(Math.abs(m.rw / m.rh - m.nw / m.nh)).toBeLessThan(0.05);
      }

      await assertNoBrokenImages(page);
      await assertNoHorizontalOverflow(page);
    }
    guard.assertClean('Header & Footer logo aspect integrity');
  });

  test('F1-05 [HTTP]: Static server blocks directory traversal outside frontend dist', async ({
    request,
  }) => {
    for (const badPath of [
      '/assets/../../secrets.e2e.php',
      '/../package.json',
      '/assets/%2e%2e/%2e%2e/db-reset.php',
    ]) {
      const res = await request.get(badPath);
      expect([403, 404]).toContain(res.status());
      const body = await res.text();
      expect(body).not.toContain('aakaaram-e2e-test-secret');
      expect(body).not.toContain('@playwright/test');
    }
  });
});

// ============================================================================
// F2 — SEO & Crawler Assets (5 tests)
// ============================================================================
test.describe('Tier 2 — F2: SEO & Crawler Assets (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]') || testInfo.title.includes('[HTTP]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F2-01 [HTTP]: og-renderer.php returns safe default brand meta for unknown product slug', async ({
    request,
  }) => {
    const res = await request.get('/api/seo/og-renderer.php?slug=non-existent-slug-999');
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain('Aakaaram Studio');
    expect(html).toContain('<meta property="og:title"');
    expect(html).toContain('<link rel="canonical"');
    expect(html).not.toContain('Fatal error');
    expect(html).not.toContain('Undefined');
  });

  test('F2-02 [API]: Unpublished product is omitted from sitemap.xml and og-renderer fallback hides it', async ({
    request,
  }) => {
    const api = await E2EApiClient.create();
    try {
      const loginRes = await api.loginAdmin();
      expect(loginRes.status()).toBe(200);

      const createRes = await api.post('/api/admin/products', {
        name: 'Secret Unpublished Prototype E2E',
        sku: 'AAK-UNPUB-901',
        slug: 'secret-unpublished-prototype-e2e',
        category_id: 1,
        price_inr: 4599,
        description: 'Hidden product that must never appear in sitemap or OG tags.',
        is_published: false,
      });
      expect(createRes.status()).toBe(201);

      const sitemapRes = await request.get('/sitemap.xml');
      expect(sitemapRes.status()).toBe(200);
      const xml = await sitemapRes.text();
      expect(xml).not.toContain('secret-unpublished-prototype-e2e');

      const ogRes = await request.get(
        '/api/seo/og-renderer.php?slug=secret-unpublished-prototype-e2e'
      );
      expect(ogRes.status()).toBe(200);
      const ogHtml = await ogRes.text();
      expect(ogHtml).not.toContain('Secret Unpublished Prototype E2E');
      expect(ogHtml).toContain('Aakaaram Studio | Premium 3D Printing');
    } finally {
      await api.dispose();
    }
  });

  test('F2-03 [API]: og-renderer.php HTML-escapes XSS characters in product name & description and bot UA works', async ({
    request,
  }) => {
    const api = await E2EApiClient.create();
    try {
      await api.loginAdmin();
      const xssSlug = 'xss-escape-check-e2e';
      const createRes = await api.post('/api/admin/products', {
        name: 'Sculpture "<script>alert(1)</script>',
        sku: 'AAK-XSS-902',
        slug: xssSlug,
        category_id: 1,
        price_inr: 999,
        short_description: 'Desc with "quotes" & <img src=x onerror=alert(1)>',
        description: 'Safe full description for XSS escape check.',
        is_published: true,
      });
      expect(createRes.status()).toBe(201);

      const botRes = await request.get(`/product/${xssSlug}`, {
        headers: { 'User-Agent': 'WhatsApp/2.23.20.0' },
      });
      expect(botRes.status()).toBe(200);
      const html = await botRes.text();
      expect(html).not.toContain('<script>alert(1)</script>');
      expect(html).not.toContain('<img src=x onerror=alert(1)>');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(html).toContain('&quot;');
    } finally {
      await api.dispose();
    }
  });

  test('F2-04 [API]: Inactive category is excluded from sitemap.xml while active categories remain', async () => {
    const api = await E2EApiClient.create();
    try {
      await api.loginAdmin();
      const catRes = await api.post('/api/admin/categories', {
        name: 'Hidden Seasonal Category',
        slug: 'hidden-seasonal-category-e2e',
        is_active: false,
      });
      expect(catRes.status()).toBe(201);

      const sitemapRes = await api.get('/sitemap.xml');
      expect(sitemapRes.status()).toBe(200);
      const xml = await sitemapRes.text();
      expect(xml).not.toContain('hidden-seasonal-category-e2e');
      expect(xml).toContain('/categories/home-decor');
    } finally {
      await api.dispose();
    }
  });

  test('F2-05 [UI]: SEOHead updates title, canonical link, and valid JSON-LD across routes cleanly', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/shop', { waitUntil: 'networkidle' });
    await expect(page).toHaveTitle(/Shop All Creations/i);

    await page.goto('/product/personalized-dual-tone-name-keychain', { waitUntil: 'networkidle' });
    await expect(page).toHaveTitle(/Name Keychain/i);

    const seoState = await page.evaluate(() => {
      const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
      const jsonLdText = document.querySelector('script#aakaaram-jsonld')?.textContent || '';
      return { canonical, jsonLdText };
    });

    expect(seoState.canonical).toContain('/product/personalized-dual-tone-name-keychain');
    const parsed = JSON.parse(seoState.jsonLdText) as Record<string, unknown>;
    expect(parsed).toBeTruthy();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('SEOHead multi-route transitions');
  });
});

// ============================================================================
// F3 — Storefront Homepage, Header, MegaMenu, Search & WhatsApp (5 tests)
// ============================================================================
test.describe('Tier 2 — F3: Homepage, Header, Search & WhatsApp (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F3-01 [UI]: Search overlay with unmatched query shows empty shop state with zero errors', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/', { waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'Search products' }).click();
    const searchInput = page.locator(
      'input[placeholder="Search lamps, keychains, Ganesha idols, temples, or custom prints..."]'
    );
    await expect(searchInput).toBeVisible();
    await searchInput.fill('zzzznonexistent999');
    await page.getByRole('button', { name: 'Search', exact: true }).click();

    await expect(page).toHaveURL(/\/shop\?q=zzzznonexistent999/);
    await expect(page.getByText('No matching products found')).toBeVisible();
    await expect(page.getByText('0 products')).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Unmatched header search');
  });

  test('F3-02 [UI]: Search overlay empty/whitespace query stays safe and close control dismisses cleanly', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/', { waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'Search products' }).click();
    const searchInput = page.locator(
      'input[placeholder="Search lamps, keychains, Ganesha idols, temples, or custom prints..."]'
    );
    await expect(searchInput).toBeVisible();
    await searchInput.fill('   ');
    await page.getByRole('button', { name: 'Search', exact: true }).click();

    // Overlay close button (first button inside fixed search modal header)
    const closeBtn = page.locator('div.fixed.inset-0 button').first();
    await closeBtn.click();
    await expect(searchInput).toBeHidden();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Whitespace search & overlay close');
  });

  test('F3-03 [UI]: Deactivated hero and custom_promo banners still render HomePage fallback cleanly', async ({
    page,
  }) => {
    const api = await E2EApiClient.create();
    try {
      await api.loginAdmin();
      const bRes = await api.get('/api/admin/banners');
      const bData = (await bRes.json()) as { banners: Array<Record<string, unknown>> };
      for (const b of bData.banners) {
        const up = await api.put(`/api/admin/banners/${b.id}`, {
          ...b,
          is_active: false,
        });
        expect(up.status()).toBe(200);
      }
    } finally {
      await api.dispose();
    }

    const guard = attachConsoleGuard(page);
    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page.locator('h1').first()).toContainText('Designed Digitally. Crafted in 3D.');
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('HomePage with deactivated banners');
  });

  test('F3-04 [UI]: WhatsApp float renders on storefront routes and is strictly hidden on /admin', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/custom-request', { waitUntil: 'networkidle' });
    const waLink = page.locator('a[aria-label="Chat with Aakaaram Studio on WhatsApp"]');
    await expect(waLink).toBeVisible();
    const href = await waLink.getAttribute('href');
    expect(href).toContain('wa.me/');

    await page.goto('/admin', { waitUntil: 'networkidle' });
    await expect(waLink).toHaveCount(0);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('WhatsApp float route visibility');
  });

  test('F3-05 [UI]: Header MegaMenu / Mobile drawer open & close cleanly without viewport overflow', async ({
    page,
  }, testInfo) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/', { waitUntil: 'networkidle' });

    if (testInfo.project.name === 'desktop-chromium') {
      const catBtn = page.locator('header nav button', { hasText: 'Categories' });
      await catBtn.click();
      await expect(page.getByRole('link', { name: /View All Categories/i })).toBeVisible();
      await assertNoHorizontalOverflow(page);

      const custBtn = page.locator('header nav button', { hasText: 'Customization' });
      await custBtn.click();
      await expect(page.locator('header a[href="/custom-request"]').first()).toBeVisible();
    } else {
      await page.getByRole('button', { name: 'Open navigation menu' }).click();
      const drawerNavLink = page.locator('a', { hasText: 'Shop All Products' }).first();
      await expect(drawerNavLink).toBeVisible();
      await assertNoHorizontalOverflow(page);
    }

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Header dropdowns / mobile drawer');
  });
});

// ============================================================================
// F4 — Catalog, Categories & Shop Filtering / Pagination (5 tests)
// ============================================================================
test.describe('Tier 2 — F4: Catalog, Categories & Shop Filtering (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F4-01 [UI]: Inverted price filter (Min > Max) shows empty state and Reset All Filters restores catalog', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/shop', { waitUntil: 'networkidle' });

    const minInput = page.locator('input[placeholder="Min ₹"]');
    const maxInput = page.locator('input[placeholder="Max ₹"]');
    await minInput.fill('999999');
    await maxInput.fill('10');

    await expect(page.getByText('No matching products found')).toBeVisible();
    await expect(page.getByText('0 products')).toBeVisible();

    await page.getByRole('button', { name: 'Reset All Filters' }).click();
    await expect(page.locator('h3').first()).toBeVisible();
    await expect(page.getByText('No matching products found')).toHaveCount(0);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Shop inverted price filter & reset');
  });

  test('F4-02 [UI]: Non-existent category slug (/categories/non-existent-e2e) renders empty state safely', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/categories/non-existent-e2e', { waitUntil: 'networkidle' });

    await expect(page.getByText('No matching products found')).toBeVisible();
    await expect(page.getByText('0 products')).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Non-existent category slug');
  });

  test('F4-03 [API]: GET /api/products clamps limit (0 -> 1, 999 -> 60) and handles out-of-range page', async () => {
    const api = await E2EApiClient.create();
    try {
      const lowRes = await api.get('/api/products?limit=0');
      expect(lowRes.status()).toBe(200);
      const lowData = (await lowRes.json()) as {
        products: unknown[];
        pagination: { limit: number; total: number; total_pages: number };
      };
      expect(lowData.pagination.limit).toBe(1);
      expect(lowData.products.length).toBe(1);
      expect(lowData.pagination.total_pages).toBe(lowData.pagination.total);

      const highRes = await api.get('/api/products?limit=999');
      expect(highRes.status()).toBe(200);
      const highData = (await highRes.json()) as { pagination: { limit: number } };
      expect(highData.pagination.limit).toBe(60);

      const pageRes = await api.get('/api/products?page=9999&limit=10');
      expect(pageRes.status()).toBe(200);
      const pageData = (await pageRes.json()) as {
        products: unknown[];
        pagination: { page: number; total: number };
      };
      expect(pageData.products).toEqual([]);
      expect(pageData.pagination.page).toBe(9999);
      expect(pageData.pagination.total).toBeGreaterThanOrEqual(10);
    } finally {
      await api.dispose();
    }
  });

  test('F4-04 [API]: GET /api/products handles exact effective price boundary, invalid sort/availability, and out_of_stock', async () => {
    const api = await E2EApiClient.create();
    try {
      // Product 1 has price_inr 249, discount_price_inr 199 => effective 199
      const exactRes = await api.get('/api/products?min_price=199&max_price=199');
      expect(exactRes.status()).toBe(200);
      const exactData = (await exactRes.json()) as { products: Array<{ id: number; effective_price_inr: number }> };
      expect(exactData.products.some((p) => p.id === 1)).toBe(true);
      for (const p of exactData.products) {
        expect(p.effective_price_inr).toBe(199);
      }

      const bogusRes = await api.get('/api/products?sort=bogus_sql&availability=invalid_val');
      expect(bogusRes.status()).toBe(200);
      const bogusData = (await bogusRes.json()) as { products: unknown[] };
      expect(bogusData.products.length).toBeGreaterThan(0);

      const oosRes = await api.get('/api/products?availability=out_of_stock');
      expect(oosRes.status()).toBe(200);
      const oosData = (await oosRes.json()) as { products: Array<{ stock_status: string }> };
      for (const p of oosData.products) {
        expect(p.stock_status).toBe('out_of_stock');
      }
    } finally {
      await api.dispose();
    }
  });

  test('F4-05 [API]: Unpublished product is excluded from catalog listing, search, and /api/products/{slug} returns 404', async () => {
    const api = await E2EApiClient.create();
    try {
      await api.loginAdmin();
      const slug = 'unpublished-catalog-check-e2e';
      const createRes = await api.post('/api/admin/products', {
        name: 'Hidden Catalog Test Piece',
        sku: 'AAK-HID-405',
        slug,
        category_id: 1,
        price_inr: 1500,
        description: 'Should remain invisible on public catalog endpoints.',
        is_published: false,
      });
      expect(createRes.status()).toBe(201);

      const listRes = await api.get('/api/products?q=Hidden+Catalog+Test+Piece');
      expect(listRes.status()).toBe(200);
      const listData = (await listRes.json()) as { products: Array<{ slug: string }> };
      expect(listData.products.some((p) => p.slug === slug)).toBe(false);

      const showRes = await api.get(`/api/products/${slug}`);
      expect(showRes.status()).toBe(404);
    } finally {
      await api.dispose();
    }
  });
});

// ============================================================================
// F5 — Product Detail, 9-Type Customization & Tamper Rejection (6 tests)
// ============================================================================
test.describe('Tier 2 — F5: Product Detail & Customization Boundaries (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F5-01 [API]: Missing required customization fields or required upload file rejected with 422', async () => {
    const api = await E2EApiClient.create();
    try {
      // Product 1 requires custom_name, colorway, font_style
      const missingText = await api.post('/api/cart/items', {
        product_id: 1,
        quantity: 1,
        customizations: {
          colorway: 'burnt-orange-charcoal',
          font_style: 'modern-sans',
        },
      });
      expect(missingText.status()).toBe(422);

      // Product 5 requires reference_photo (image_upload)
      const missingUpload = await api.post('/api/cart/items', {
        product_id: 5,
        quantity: 1,
        customizations: {
          figure_count: '2-figures',
          figurine_palette: 'ivory-terracotta',
        },
        uploaded_files: {},
      });
      expect(missingUpload.status()).toBe(422);
      const body = (await missingUpload.json()) as { message: string };
      expect(body.message).toContain('upload the required file');
    } finally {
      await api.dispose();
    }
  });

  test('F5-02 [API]: Forged/invalid option values on select, color, and multiselect rejected with 422', async () => {
    const api = await E2EApiClient.create();
    try {
      const badSelect = await api.post('/api/cart/items', {
        product_id: 1,
        quantity: 1,
        customizations: {
          custom_name: 'AARAV',
          colorway: 'burnt-orange-charcoal',
          font_style: 'tampered-free-font',
        },
      });
      expect(badSelect.status()).toBe(422);

      // Product 8 has multiselect desk_modules
      const badMulti = await api.post('/api/cart/items', {
        product_id: 8,
        quantity: 1,
        customizations: {
          desk_color: 'terracotta-sand',
          desk_modules: ['watch-cradle', 'tampered-free-module'],
        },
      });
      expect(badMulti.status()).toBe(422);
    } finally {
      await api.dispose();
    }
  });

  test('F5-03 [API]: Server ignores tampered prices, recomputes option deltas, and enforces max_length=12', async () => {
    const api = await E2EApiClient.create();
    try {
      const res = await api.post('/api/cart/items', {
        product_id: 1,
        quantity: 1,
        unit_base_price: 1,
        unit_customization_price: 0,
        line_total: 1,
        customizations: {
          custom_name: 'ABCDEFGHIJKLMNOPQRST', // 20 chars, max_length=12
          colorway: 'gold-silk', // +40
          font_style: 'script', // +50
        },
      });
      expect(res.status()).toBe(201);
      const data = (await res.json()) as {
        items: Array<{
          unit_base_price: number;
          unit_customization_price: number;
          line_total: number;
          customizations: { custom_name: { value: string } };
        }>;
      };
      expect(data.items.length).toBe(1);
      expect(data.items[0].unit_base_price).toBe(199);
      expect(data.items[0].unit_customization_price).toBe(90);
      expect(data.items[0].line_total).toBe(289);
      expect(data.items[0].customizations.custom_name.value).toBe('ABCDEFGHIJKL');
      expect(data.items[0].customizations.custom_name.value.length).toBe(12);
    } finally {
      await api.dispose();
    }
  });

  test('F5-04 [API]: discount_price_inr <= 0 guard prevents free ₹0 pricing and rejects negative or >= price_inr', async () => {
    const api = await E2EApiClient.create();
    try {
      await api.loginAdmin();

      const negRes = await api.post('/api/admin/products', {
        name: 'Neg Discount Test',
        sku: 'AAK-DISC-NEG',
        category_id: 1,
        price_inr: 500,
        discount_price_inr: -10,
        description: 'Negative discount must be rejected.',
      });
      expect(negRes.status()).toBe(422);

      const gteRes = await api.post('/api/admin/products', {
        name: 'Higher Discount Test',
        sku: 'AAK-DISC-GTE',
        category_id: 1,
        price_inr: 500,
        discount_price_inr: 500,
        description: 'Discount >= regular price must be rejected.',
      });
      expect(gteRes.status()).toBe(422);

      // discount_price_inr = 0 normalizes to null -> uses regular price 500
      const zeroRes = await api.post('/api/admin/products', {
        name: 'Zero Discount Normalized',
        sku: 'AAK-DISC-ZERO',
        slug: 'zero-discount-normalized-e2e',
        category_id: 1,
        price_inr: 500,
        discount_price_inr: 0,
        description: 'Zero discount should fall back to regular price.',
      });
      expect(zeroRes.status()).toBe(201);

      const showRes = await api.get('/api/products/zero-discount-normalized-e2e');
      expect(showRes.status()).toBe(200);
      const showData = (await showRes.json()) as {
        product: { price_inr: number; discount_price_inr: number | null; effective_price_inr: number };
      };
      expect(showData.product.discount_price_inr).toBeNull();
      expect(showData.product.effective_price_inr).toBe(500);
    } finally {
      await api.dispose();
    }
  });

  test('F5-05 [API]: Quantity clamping (0->1, 999->50), in_stock limit (422), and forged upload stored_path (422)', async () => {
    const api = await E2EApiClient.create();
    try {
      // Quantity 0 clamps to 1 on made_to_order Product 1
      const q0Res = await api.post('/api/cart/items', {
        product_id: 1,
        quantity: 0,
        customizations: {
          custom_name: 'MINQTY',
          colorway: 'burnt-orange-charcoal',
          font_style: 'modern-sans',
        },
      });
      expect(q0Res.status()).toBe(201);
      const q0Data = (await q0Res.json()) as { items: Array<{ quantity: number }> };
      expect(q0Data.items[0].quantity).toBe(1);

      // Product 4 is in_stock with stock_qty 14 -> quantity 15 rejected
      const overStock = await api.post('/api/cart/items', {
        product_id: 4,
        quantity: 15,
      });
      expect(overStock.status()).toBe(422);

      // Forged stored_path on Product 5 rejected
      const forgedUpload = await api.post('/api/cart/items', {
        product_id: 5,
        quantity: 1,
        customizations: {
          figure_count: '2-figures',
          figurine_palette: 'ivory-terracotta',
        },
        uploaded_files: {
          reference_photo: {
            stored_path: 'inquiries/2026-11/00000000000000000000000000000000.png',
            original_name: 'forged.png',
          },
        },
      });
      expect(forgedUpload.status()).toBe(422);
    } finally {
      await api.dispose();
    }
  });

  test('F5-06 [UI]: Product Detail enforces maxLength=12, qty lower bound=1, and live multiselect price toggle', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/product/personalized-dual-tone-name-keychain', { waitUntil: 'networkidle' });
    const nameInput = page.locator('input[placeholder="e.g. AARAV"]');
    await expect(nameInput).toBeVisible();
    await nameInput.fill('ABCDEFGHIJKLMNOP');
    await expect(nameInput).toHaveValue('ABCDEFGHIJKL');

    const decBtn = page.getByRole('button', { name: 'Decrease quantity' });
    const incBtn = page.getByRole('button', { name: 'Increase quantity' });
    await decBtn.click();
    await expect(page.getByText('Total (1 item)')).toBeVisible();
    await incBtn.click();
    await expect(page.getByText('Total (2 items)')).toBeVisible();

    await page.goto('/product/modular-architectural-desk-organizer-set', { waitUntil: 'networkidle' });
    const watchCheckbox = page.locator('label', { hasText: 'Extra Watch / Ring Cradle' }).locator('input[type="checkbox"]');
    await watchCheckbox.check();
    await expect(page.getByText('Customization Charges')).toBeVisible();
    await watchCheckbox.uncheck();
    await expect(page.getByText('Customization Charges')).toHaveCount(0);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Product Detail UI boundary checks');
  });
});

// ============================================================================
// F6 — Custom Request Workflow (/custom-request) & Upload Security (6 tests)
// ============================================================================
test.describe('Tier 2 — F6: Custom Request & Upload Security (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F6-01 [API]: Rejects executable .php upload with 422', async () => {
    const fixtures = generateSampleFiles();
    const api = await E2EApiClient.create();
    try {
      const res = await api.uploadFile('/api/uploads/inquiry', fixtures.invalidPhp, 'application/x-php');
      expect(res.status()).toBe(422);
      const data = (await res.json()) as { message: string };
      expect(data.message).toContain('Unsupported file type');
    } finally {
      await api.dispose();
    }
  });

  test('F6-02 [API]: Rejects fake-magic .png containing PHP payload with 422', async () => {
    const fixtures = generateSampleFiles();
    const api = await E2EApiClient.create();
    try {
      const res = await api.uploadFile('/api/uploads/inquiry', fixtures.invalidFakePng, 'image/png');
      expect(res.status()).toBe(422);
      const data = (await res.json()) as { ok: boolean };
      expect(data.ok).toBe(false);
    } finally {
      await api.dispose();
    }
  });

  test('F6-03 [API]: Rejects XSS SVG containing script/onload payload with 422', async () => {
    const fixtures = generateSampleFiles();
    const api = await E2EApiClient.create();
    try {
      const res = await api.uploadFile('/api/uploads/inquiry', fixtures.invalidXssSvg, 'image/svg+xml');
      expect(res.status()).toBe(422);
      const data = (await res.json()) as { message: string };
      expect(data.message).toContain('Rejected potentially unsafe SVG contents');
    } finally {
      await api.dispose();
    }
  });

  test('F6-04 [API]: Rejects missing file multipart (400) and forged MZ executable disguised as .pdf/.stl (422)', async () => {
    const api = await E2EApiClient.create();
    try {
      const csrf = await api.getCsrfToken();
      const emptyRes = await api.context.post('/api/uploads/inquiry', {
        headers: { 'X-CSRF-Token': csrf },
      });
      expect(emptyRes.status()).toBe(400);

      fs.mkdirSync(E2E_TMP_FIXTURES_DIR, { recursive: true });
      const fakePdfPath = path.join(E2E_TMP_FIXTURES_DIR, 'forged-mz-header.pdf');
      fs.writeFileSync(fakePdfPath, 'MZ\x90\x00This program cannot be run in DOS mode');
      const fakePdfRes = await api.uploadFile('/api/uploads/inquiry', fakePdfPath, 'application/pdf');
      expect(fakePdfRes.status()).toBe(422);

      const fakeStlPath = path.join(E2E_TMP_FIXTURES_DIR, 'forged-mz-header.stl');
      fs.writeFileSync(fakeStlPath, 'MZ\x90\x00This program cannot be run in DOS mode');
      const fakeStlRes = await api.uploadFile('/api/uploads/customization', fakeStlPath, 'model/stl');
      expect(fakeStlRes.status()).toBe(422);
    } finally {
      await api.dispose();
    }
  });

  test('F6-05 [API]: POST /api/inquiries rejects short description, invalid contact, and cross-bucket stored_path (422)', async () => {
    const fixtures = generateSampleFiles();
    const api = await E2EApiClient.create();
    try {
      // Upload valid image into customization bucket (NOT inquiries bucket)
      const custUpload = await api.uploadFile('/api/uploads/customization', fixtures.validPng, 'image/png');
      expect(custUpload.status()).toBe(201);
      const custData = (await custUpload.json()) as { file: { stored_path: string; original_name: string } };

      const shortDesc = await api.post('/api/inquiries', {
        name: 'Aarav',
        phone: '9876543210',
        email: 'aarav@example.com',
        description: 'Too short',
      });
      expect(shortDesc.status()).toBe(422);

      const badPhone = await api.post('/api/inquiries', {
        name: 'Aarav',
        phone: '12345',
        email: 'aarav@example.com',
        description: 'Need a custom 3D printed bracket in PETG.',
      });
      expect(badPhone.status()).toBe(422);

      const crossBucket = await api.post('/api/inquiries', {
        name: 'Aarav',
        phone: '9876543210',
        email: 'aarav@example.com',
        description: 'Need a custom 3D printed bracket in PETG.',
        files: [
          {
            stored_path: custData.file.stored_path,
            original_name: custData.file.original_name,
          },
        ],
      });
      expect(crossBucket.status()).toBe(422);
    } finally {
      await api.dispose();
    }
  });

  test('F6-06 [UI]: /custom-request required validation blocks empty submit cleanly with zero console errors', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/custom-request', { waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'Request Custom Quotation' }).click();
    await expect(page.locator('h1').first()).toContainText("Imagine It. We'll Print It.");
    await expect(page.getByText(/Inquiry ID:/i)).toHaveCount(0);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Custom Request UI empty submit validation');
  });
});

// ============================================================================
// F7 — Persistent Cart & Coupon Engine (6 tests)
// ============================================================================
test.describe('Tier 2 — F7: Persistent Cart & Coupon Engine (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F7-01 [API]: Logout clears cart cookie and prevents guest replay of authenticated user cart_token', async () => {
    const api = await E2EApiClient.create();
    try {
      const reg = await api.registerCustomer({
        name: 'Cart Owner',
        email: 'cartowner-f7@example.com',
        password: 'Password@123',
        phone: '9876543210',
      });
      expect(reg.status()).toBe(201);

      const addRes = await api.post('/api/cart/items', { product_id: 4, quantity: 1 });
      expect(addRes.status()).toBe(201);
      const addData = (await addRes.json()) as { cart_token: string; items: unknown[] };
      expect(addData.items.length).toBe(1);
      const userCartToken = addData.cart_token;

      await api.logout();

      // Replaying the user's cart_token as a guest must NOT reveal user's items
      const guestRes = await api.get('/api/cart', { 'X-Cart-Token': userCartToken });
      expect(guestRes.status()).toBe(200);
      const guestData = (await guestRes.json()) as { cart_token: string; items: unknown[] };
      expect(guestData.items).toEqual([]);
      expect(guestData.cart_token).not.toBe(userCartToken);
    } finally {
      await api.dispose();
    }
  });

  test('F7-02 [API]: Coupon min_order_inr boundaries reject WELCOME10 below ₹499 and AAKAARAM150 below ₹1,499', async () => {
    const api = await E2EApiClient.create();
    try {
      // Product 1 = ₹199 (< ₹499)
      await api.post('/api/cart/items', {
        product_id: 1,
        quantity: 1,
        customizations: {
          custom_name: 'TEST',
          colorway: 'burnt-orange-charcoal',
          font_style: 'modern-sans',
        },
      });
      const r1 = await api.post('/api/cart/coupon', { code: 'WELCOME10' });
      expect(r1.status()).toBe(422);
      const d1 = (await r1.json()) as { message: string };
      expect(d1.message).toContain('499');

      // Product 2 = ₹649 (< ₹1,499)
      const api2 = await E2EApiClient.create();
      try {
        await api2.post('/api/cart/items', {
          product_id: 2,
          quantity: 1,
          customizations: {
            dragon_color: 'bronze-terracotta',
            dragon_size: '22cm',
          },
        });
        const r2 = await api2.post('/api/cart/coupon', { code: 'AAKAARAM150' });
        expect(r2.status()).toBe(422);
        const d2 = (await r2.json()) as { message: string };
        expect(d2.message).toContain('1,499');
      } finally {
        await api2.dispose();
      }
    } finally {
      await api.dispose();
    }
  });

  test('F7-03 [API]: Expired/inactive coupons rejected (422) and usage_limit=1 enforced atomically across orders', async () => {
    const adminApi = await E2EApiClient.create();
    const guest1 = await E2EApiClient.create();
    const guest2 = await E2EApiClient.create();
    try {
      await adminApi.loginAdmin();

      // Inactive coupon
      await adminApi.post('/api/admin/coupons', {
        code: 'INACTIVE50',
        discount_type: 'fixed',
        discount_value: 50,
        min_order_inr: 100,
        is_active: false,
      });
      // Expired coupon
      await adminApi.post('/api/admin/coupons', {
        code: 'EXPIRED50',
        discount_type: 'fixed',
        discount_value: 50,
        min_order_inr: 100,
        expires_at: '2020-01-01 00:00:00',
        is_active: true,
      });
      // Single-use coupon
      await adminApi.post('/api/admin/coupons', {
        code: 'ONCE100',
        discount_type: 'fixed',
        discount_value: 100,
        min_order_inr: 500,
        usage_limit: 1,
        is_active: true,
      });

      await guest1.post('/api/cart/items', { product_id: 4, quantity: 1 }); // ₹1,299
      expect((await guest1.post('/api/cart/coupon', { code: 'INACTIVE50' })).status()).toBe(422);
      expect((await guest1.post('/api/cart/coupon', { code: 'EXPIRED50' })).status()).toBe(422);

      // First use succeeds
      expect((await guest1.post('/api/cart/coupon', { code: 'ONCE100' })).status()).toBe(200);
      const order1 = await guest1.post('/api/checkout/place-order', {
        customer_name: 'First Buyer',
        customer_email: 'first@example.com',
        customer_phone: '9876543210',
        address_line1: '101 Studio Lane',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pin_code: '380015',
        payment_method: 'cod',
      });
      expect(order1.status()).toBe(201);

      // Second use fails
      await guest2.post('/api/cart/items', { product_id: 4, quantity: 1 });
      const secondApply = await guest2.post('/api/cart/coupon', { code: 'ONCE100' });
      expect(secondApply.status()).toBe(422);
      const msgData = (await secondApply.json()) as { message: string };
      expect(msgData.message).toContain('usage limit');
    } finally {
      await adminApi.dispose();
      await guest1.dispose();
      await guest2.dispose();
    }
  });

  test('F7-04 [API]: updateItem guards against out-of-stock (422), unpublished (404), and quantity <= 0 deletes item', async () => {
    const adminApi = await E2EApiClient.create();
    const guestApi = await E2EApiClient.create();
    try {
      await adminApi.loginAdmin();
      const prodRes = await adminApi.post('/api/admin/products', {
        name: 'Cart Guard Temp Product',
        sku: 'AAK-GUARD-704',
        category_id: 1,
        price_inr: 800,
        description: 'Temp product for cart updateItem guards.',
        stock_status: 'in_stock',
        stock_qty: 10,
        is_published: true,
      });
      expect(prodRes.status()).toBe(201);
      const { id: prodId } = (await prodRes.json()) as { id: number };

      const addRes = await guestApi.post('/api/cart/items', { product_id: prodId, quantity: 1 });
      expect(addRes.status()).toBe(201);
      const addData = (await addRes.json()) as { items: Array<{ id: number }> };
      const itemId = addData.items[0].id;

      // Admin marks out_of_stock
      await adminApi.put(`/api/admin/products/${prodId}`, {
        name: 'Cart Guard Temp Product',
        sku: 'AAK-GUARD-704',
        category_id: 1,
        price_inr: 800,
        description: 'Temp product for cart updateItem guards.',
        stock_status: 'out_of_stock',
        stock_qty: 0,
        is_published: true,
      });
      const oosPatch = await guestApi.patch(`/api/cart/items/${itemId}`, { quantity: 2 });
      expect(oosPatch.status()).toBe(422);

      // Admin unpublishes product
      await adminApi.put(`/api/admin/products/${prodId}`, {
        name: 'Cart Guard Temp Product',
        sku: 'AAK-GUARD-704',
        category_id: 1,
        price_inr: 800,
        description: 'Temp product for cart updateItem guards.',
        stock_status: 'in_stock',
        stock_qty: 10,
        is_published: false,
      });
      const unpubPatch = await guestApi.patch(`/api/cart/items/${itemId}`, { quantity: 2 });
      expect(unpubPatch.status()).toBe(404);

      // Quantity <= 0 deletes item even cleanly
      const delPatch = await guestApi.patch(`/api/cart/items/${itemId}`, { quantity: 0 });
      expect(delPatch.status()).toBe(200);
      const delData = (await delPatch.json()) as { items: unknown[] };
      expect(delData.items).toEqual([]);
    } finally {
      await adminApi.dispose();
      await guestApi.dispose();
    }
  });

  test('F7-05 [API]: Live DB price sync recomputes cart line_total when admin updates product price', async () => {
    const adminApi = await E2EApiClient.create();
    const guestApi = await E2EApiClient.create();
    try {
      const addRes = await guestApi.post('/api/cart/items', { product_id: 4, quantity: 2 });
      expect(addRes.status()).toBe(201);
      const initial = (await addRes.json()) as { items: Array<{ unit_base_price: number; line_total: number }> };
      expect(initial.items[0].unit_base_price).toBe(1299);
      expect(initial.items[0].line_total).toBe(2598);

      await adminApi.loginAdmin();
      const prodGet = await adminApi.get('/api/admin/products/4');
      const prodJson = (await prodGet.json()) as { product: Record<string, unknown> };
      await adminApi.put('/api/admin/products/4', {
        ...prodJson.product,
        price_inr: 1600,
        discount_price_inr: 1400,
      });

      const refreshed = await guestApi.get('/api/cart');
      expect(refreshed.status()).toBe(200);
      const refData = (await refreshed.json()) as { items: Array<{ unit_base_price: number; line_total: number }> };
      expect(refData.items[0].unit_base_price).toBe(1400);
      expect(refData.items[0].line_total).toBe(2800);
    } finally {
      await adminApi.dispose();
      await guestApi.dispose();
    }
  });

  test('F7-06 [UI]: Empty /cart renders empty-bag state and recovery CTAs with zero console errors', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/cart', { waitUntil: 'networkidle' });

    await expect(page.locator('h1').first()).toContainText('Shopping Bag');
    await expect(page.getByText('Your studio bag is empty')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore Catalog' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Custom 3D Request' })).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Empty Cart (/cart)');
  });
});
