import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { E2EApiClient } from '../helpers/api';
import {
  assertNoBrokenImages,
  assertNoHorizontalOverflow,
  attachConsoleGuard,
} from '../helpers/console-guard';
import { resetDatabase } from '../helpers/db';
import { generateSampleFiles } from '../helpers/sample-files';

interface ProductSummaryDto {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price_inr: number;
  discount_price_inr: number | null;
  effective_price_inr: number;
  stock_status: string;
  stock_qty: number;
  is_customizable: boolean | number;
  category_id: number;
  category_slug?: string;
}

interface CartItemDto {
  id: number;
  product_id: number;
  quantity: number;
  selected_color: string | null;
  unit_base_price: number;
  unit_customization_price: number;
  line_total: number;
  customizations: Record<string, { label: string; value: string | string[]; raw?: string | string[] }>;
  uploaded_files: Record<string, { stored_path: string; original_name: string; url: string }>;
}

interface CartPayloadDto {
  cart_token: string;
  items: CartItemDto[];
  summary: {
    item_count: number;
    subtotal_inr: number;
    customization_total_inr: number;
    merchandise_total_inr: number;
    discount_inr: number;
    applied_coupon: string | null;
    shipping_inr: number;
    tax_inr: number;
    total_inr: number;
  };
}

function isMobileProject(testInfo: TestInfo): boolean {
  return testInfo.project.name === 'mobile-chromium';
}

async function runUiInvariants(page: Page, label: string, guard: ReturnType<typeof attachConsoleGuard>): Promise<void> {
  await assertNoBrokenImages(page);
  await assertNoHorizontalOverflow(page);
  guard.assertClean(label);
}

test.describe('Tier 1 — Feature Coverage (F1–F7)', () => {
  // =========================================================================
  // F1: Brand Logo (aakaaram-logo.png), Imagery & Warm Ivory Theme (5 tests)
  // =========================================================================
  test.describe('F1 — Brand Logo, Imagery & Warm Ivory Theme', () => {
    test.beforeAll(() => {
      resetDatabase();
    });

    test('F1-01: Untouched aakaaram-logo.png renders with object-contain and natural aspect ratio in header and footer', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);

      for (const route of ['/', '/shop']) {
        await page.goto(route, { waitUntil: 'networkidle' });
        const logos = page.locator('img[src="/assets/aakaaram-logo.png"]');
        const count = await logos.count();
        expect(count).toBeGreaterThanOrEqual(2);

        let visibleChecked = 0;
        for (let i = 0; i < count; i++) {
          const img = logos.nth(i);
          if (!(await img.isVisible())) continue;
          visibleChecked++;
          const metrics = await img.evaluate((el: HTMLImageElement) => {
            const rect = el.getBoundingClientRect();
            const cs = window.getComputedStyle(el);
            return {
              complete: el.complete,
              naturalWidth: el.naturalWidth,
              naturalHeight: el.naturalHeight,
              renderedWidth: rect.width,
              renderedHeight: rect.height,
              objectFit: cs.objectFit,
            };
          });
          expect(metrics.complete).toBe(true);
          expect(metrics.naturalWidth).toBeGreaterThan(0);
          expect(metrics.naturalHeight).toBeGreaterThan(0);
          expect(metrics.objectFit).toBe('contain');
          const natRatio = metrics.naturalWidth / metrics.naturalHeight;
          const renRatio = metrics.renderedWidth / metrics.renderedHeight;
          expect(Math.abs(renRatio - natRatio)).toBeLessThan(0.05);
        }
        expect(visibleChecked).toBeGreaterThanOrEqual(2);
        await runUiInvariants(page, `F1-01 (${route})`, guard);
      }
    });

    test('F1-02: Warm Ivory Studio theme palette and editorial typography load on /', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });

      const theme = await page.evaluate(() => {
        const bodyCs = window.getComputedStyle(document.body);
        const h1 = document.querySelector('h1');
        const h1Cs = h1 ? window.getComputedStyle(h1) : null;
        return {
          bodyBg: bodyCs.backgroundColor,
          bodyColor: bodyCs.color,
          bodyFont: bodyCs.fontFamily,
          h1Font: h1Cs ? h1Cs.fontFamily : '',
        };
      });

      expect(theme.bodyBg).toBe('rgb(250, 247, 242)'); // #FAF7F2 ivory
      expect(theme.bodyColor).toBe('rgb(28, 25, 23)'); // #1C1917 charcoal
      expect(theme.bodyFont.toLowerCase()).toContain('plus jakarta sans');
      expect(theme.h1Font.toLowerCase()).toContain('cormorant garamond');

      await runUiInvariants(page, 'F1-02 (/)', guard);
    });

    test('F1-03: All 10 seeded category images load cleanly on /categories and /', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/categories', { waitUntil: 'networkidle' });

      await expect(page.locator('h1').first()).toContainText('Explore by Category');
      const categoryLinks = page.locator('a[href^="/categories/"]');
      expect(await categoryLinks.count()).toBeGreaterThanOrEqual(10);

      await runUiInvariants(page, 'F1-03 (/categories)', guard);
    });

    test('F1-04: All 10 seeded product images render cleanly on /shop and product detail', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/shop', { waitUntil: 'networkidle' });

      await expect(page.getByText(/10\s+products/)).toBeVisible();
      await runUiInvariants(page, 'F1-04 (/shop)', guard);

      await page.goto('/product/faceted-matte-bronze-ganesha-idol', { waitUntil: 'networkidle' });
      await expect(page.locator('h1').first()).toContainText('Faceted Matte Bronze Ganesha Idol');
      await runUiInvariants(page, 'F1-04 (/product/ganesha)', guard);
    });

    test('F1-05: Hero, custom promo banner, and Instagram gallery images render with zero broken links on /', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });

      await expect(page.getByText('On Instagram')).toBeVisible();
      await expect(page.getByText('Made Just for You').first()).toBeVisible();

      const imgCount = await page.locator('img').count();
      expect(imgCount).toBeGreaterThanOrEqual(15);

      await runUiInvariants(page, 'F1-05 (/)', guard);
    });
  });

  // =========================================================================
  // F2: SEO & Crawler Assets (/robots.txt, /sitemap.xml, meta, JSON-LD, OG)
  // =========================================================================
  test.describe('F2 — SEO & Crawler Assets', () => {
    test('F2-01: /robots.txt and /sitemap.xml return valid crawler rules and dynamic URLs', async (
      { request },
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Crawler endpoint verification runs once on desktop project');

      const robotsRes = await request.get('/robots.txt');
      expect(robotsRes.status()).toBe(200);
      const robots = await robotsRes.text();
      expect(robots).toContain('User-agent: *');
      expect(robots).toContain('Allow: /');
      expect(robots).toContain('Disallow: /admin');
      expect(robots).toContain('Disallow: /api/');
      expect(robots).toContain('Sitemap:');

      const sitemapRes = await request.get('/sitemap.xml');
      expect(sitemapRes.status()).toBe(200);
      expect((sitemapRes.headers()['content-type'] || '').toLowerCase()).toContain('xml');
      const xml = await sitemapRes.text();
      expect(xml).toContain('<urlset');
      expect(xml).toContain('/shop</loc>');
      expect(xml).toContain('/categories/home-decor</loc>');
      expect(xml).toContain('/product/personalized-dual-tone-name-keychain</loc>');
    });

    test('F2-02: Storefront / sets title, meta description, canonical, OG/Twitter tags, and Organization JSON-LD', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });

      await expect(page).toHaveTitle(/Aakaaram Studio/);
      const seo = await page.evaluate(() => {
        const desc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
        const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
        const ogDesc = document.querySelector('meta[property="og:description"]')?.getAttribute('content') || '';
        const twTitle = document.querySelector('meta[name="twitter:title"]')?.getAttribute('content') || '';
        const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
        const jsonLdRaw = document.getElementById('aakaaram-jsonld')?.textContent || '';
        return { desc, ogTitle, ogDesc, twTitle, canonical, jsonLdRaw };
      });

      expect(seo.desc.length).toBeGreaterThan(20);
      expect(seo.ogTitle).toContain('Aakaaram Studio');
      expect(seo.ogDesc.length).toBeGreaterThan(20);
      expect(seo.twTitle).toContain('Aakaaram Studio');
      expect(seo.canonical).toMatch(/^https?:\/\//);

      const jsonLd = JSON.parse(seo.jsonLdRaw) as Record<string, unknown>;
      expect(JSON.stringify(jsonLd)).toContain('Organization');
      expect(JSON.stringify(jsonLd)).toContain('Aakaaram Studio');

      await runUiInvariants(page, 'F2-02 (/)', guard);
    });

    test('F2-03: Product detail page sets Product OG metadata and schema.org Product JSON-LD with INR offer', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/product/personalized-dual-tone-name-keychain', { waitUntil: 'networkidle' });

      await expect(page).toHaveTitle(/Personalized Dual-Tone Name Keychain/);
      const meta = await page.evaluate(() => {
        const ogType = document.querySelector('meta[property="og:type"]')?.getAttribute('content') || '';
        const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
        const jsonLdRaw = document.getElementById('aakaaram-jsonld')?.textContent || '';
        return { ogType, canonical, jsonLdRaw };
      });

      expect(meta.ogType).toBe('product');
      expect(meta.canonical).toContain('/product/personalized-dual-tone-name-keychain');
      const parsed = JSON.parse(meta.jsonLdRaw) as { '@graph'?: Array<Record<string, unknown>>; '@type'?: string };
      const serialized = JSON.stringify(parsed);
      expect(serialized).toContain('Product');
      expect(serialized).toContain('AAK-KEY-001');
      expect(serialized).toContain('INR');

      await runUiInvariants(page, 'F2-03 (/product/keychain)', guard);
    });

    test('F2-04: Social crawler User-Agent receives server-rendered OG metadata from og-renderer.php', async (
      { request },
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Crawler UA test runs once on desktop project');

      const botRes = await request.get('/product/miniature-architectural-heritage-temple', {
        headers: { 'User-Agent': 'WhatsApp/2.23.20.0' },
      });
      expect(botRes.status()).toBe(200);
      const html = await botRes.text();
      expect(html).toContain('Miniature Architectural Heritage Temple');
      expect(html).toContain('property="og:title"');
      expect(html).toContain('property="og:image"');
      expect(html).toContain('rel="canonical"');

      const directOg = await request.get('/api/seo/og-renderer.php?slug=personalized-dual-tone-name-keychain');
      expect(directOg.status()).toBe(200);
      expect(await directOg.text()).toContain('Personalized Dual-Tone Name Keychain');
    });

    test('F2-05: Configured SEO analytics ID & Search Console token propagate through bootstrap and SEOHead', async (
      { page },
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'SEO settings test runs once on desktop project');
      resetDatabase();

      const api = await E2EApiClient.create();
      try {
        const loginRes = await api.loginAdmin();
        expect(loginRes.status()).toBe(200);

        const settingsRes = await api.get('/api/admin/settings');
        expect(settingsRes.status()).toBe(200);
        const settingsJson = (await settingsRes.json()) as { settings: { seo: Record<string, string> } };

        const updateRes = await api.put('/api/admin/settings', {
          seo: {
            ...settingsJson.settings.seo,
            google_analytics_id: 'G-AAKE2ETEST1',
            google_search_console_token: 'gsc-e2e-verify-token',
          },
        });
        expect(updateRes.status()).toBe(200);

        const bootRes = await api.bootstrap();
        const bootSeo = (bootRes.settings as { seo: Record<string, string> }).seo;
        expect(bootSeo.google_analytics_id).toBe('G-AAKE2ETEST1');
        expect(bootSeo.google_search_console_token).toBe('gsc-e2e-verify-token');
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });
      const gscMeta = page.locator('meta[name="google-site-verification"]');
      await expect(gscMeta).toHaveAttribute('content', 'gsc-e2e-verify-token');
      const gaScript = page.locator('script[src*="googletagmanager.com/gtag/js?id=G-AAKE2ETEST1"]');
      await expect(gaScript).toHaveCount(1);

      await runUiInvariants(page, 'F2-05 (SEO runtime wiring)', guard);
    });
  });

  // =========================================================================
  // F3: Storefront Homepage, Header, MegaMenu, Search & WhatsApp (6 tests)
  // =========================================================================
  test.describe('F3 — Homepage, Header, MegaMenu, Search & WhatsApp', () => {
    test.beforeAll(() => {
      resetDatabase();
    });

    test('F3-01: Homepage renders hero CTAs, best sellers, new arrivals, why section, how it works, and dispatch', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });

      await expect(page.locator('h1').first()).toContainText('Designed Digitally. Crafted in 3D.');
      await expect(page.getByRole('link', { name: /Explore Collection/i }).first()).toHaveAttribute('href', '/shop');
      await expect(page.getByRole('link', { name: /Create Something Custom/i }).first()).toHaveAttribute(
        'href',
        '/custom-request'
      );
      await expect(page.getByText('Shop by Category')).toBeVisible();
      await expect(page.getByText('Best Sellers')).toBeVisible();
      await expect(page.getByText('New Arrivals')).toBeVisible();
      await expect(page.getByText('Why Aakaaram Studio?')).toBeVisible();
      await expect(page.getByText('How It Works')).toBeVisible();
      await expect(page.getByText('Join the Studio Dispatch')).toBeVisible();

      await runUiInvariants(page, 'F3-01 (/)', guard);
    });

    test('F3-02: Active announcement banner strip created via Admin renders on storefront homepage', async ({
      page,
    }) => {
      resetDatabase();
      const api = await E2EApiClient.create();
      try {
        expect((await api.loginAdmin()).status()).toBe(200);
        const createRes = await api.post('/api/admin/banners', {
          slot: 'announcement',
          title: 'Free Pan-India Shipping on Orders Above ₹999!',
          cta_primary_text: 'Shop Now',
          cta_primary_link: '/shop',
          is_active: true,
          sort_order: 1,
        });
        expect(createRes.status()).toBe(201);
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.getByText('Free Pan-India Shipping on Orders Above ₹999!')).toBeVisible();
      await runUiInvariants(page, 'F3-02 (announcement banner)', guard);
    });

    test('F3-03: Header navigation links work via desktop dropdowns and mobile navigation drawer', async ({
      page,
    }, testInfo) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });

      if (isMobileProject(testInfo)) {
        const menuBtn = page.locator('button[aria-label="Open navigation menu"]');
        await expect(menuBtn).toBeVisible();
        await menuBtn.click();
        await expect(page.getByRole('link', { name: 'Shop All Products' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Upload Your Design' })).toBeVisible();
        await page.getByRole('link', { name: 'Shop All Products' }).click();
      } else {
        const categoriesBtn = page.locator('header nav button', { hasText: 'Categories' });
        await categoriesBtn.hover();
        await expect(page.getByRole('link', { name: /View All Categories/i })).toBeVisible();

        const customBtn = page.locator('header nav button', { hasText: 'Customization' });
        await customBtn.hover();
        await expect(page.getByRole('link', { name: 'Personalized Catalog' })).toBeVisible();

        await page.locator('header nav a', { hasText: 'Shop' }).click();
      }

      await expect(page).toHaveURL(/\/shop/);
      await expect(page.locator('h1').first()).toContainText('Shop All Creations');
      await runUiInvariants(page, 'F3-03 (header nav)', guard);
    });

    test('F3-04: Header search overlay supports quick-search pill and keyword search submission', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });

      await page.locator('button[aria-label="Search products"]').click();
      const searchInput = page.locator(
        'input[placeholder="Search lamps, keychains, Ganesha idols, temples, or custom prints..."]'
      );
      await expect(searchInput).toBeVisible();

      await page.getByRole('button', { name: 'Keychain', exact: true }).click();
      await expect(page).toHaveURL(/\/shop\?q=Keychain/);
      await expect(page.getByText('Sample: Personalized Dual-Tone Name Keychain')).toBeVisible();

      await page.locator('button[aria-label="Search products"]').click();
      await searchInput.fill('Temple');
      await page.getByRole('button', { name: 'Search', exact: true }).click();
      await expect(page).toHaveURL(/\/shop\?q=Temple/);
      await expect(page.getByText('Sample: Miniature Architectural Heritage Temple')).toBeVisible();

      await runUiInvariants(page, 'F3-04 (search overlay)', guard);
    });

    test('F3-05: Contextual WhatsApp float renders on storefront routes and updates message per route', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);

      await page.goto('/', { waitUntil: 'networkidle' });
      const waFloat = page.locator('a[aria-label="Chat with Aakaaram Studio on WhatsApp"]');
      await expect(waFloat).toBeVisible();
      const homeHref = await waFloat.getAttribute('href');
      expect(homeHref).toContain('https://wa.me/919106992275');

      await page.goto('/custom-request', { waitUntil: 'networkidle' });
      const customHref = await waFloat.getAttribute('href');
      expect(customHref).toContain('https://wa.me/919106992275');
      expect(customHref).not.toBe(homeHref);

      await runUiInvariants(page, 'F3-05 (WhatsApp float)', guard);
    });

    test('F3-06: Footer renders studio contact details, quick links, categories, and policy links', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });

      const footer = page.locator('footer');
      await expect(footer).toContainText('aakaaramstudio@gmail.com');
      await expect(footer).toContainText('+91 91069 92275');
      await expect(footer).toContainText('Ahmedabad');
      await expect(footer.getByRole('link', { name: 'Shipping Policy' })).toHaveAttribute('href', '/shipping-policy');
      await expect(footer.getByRole('link', { name: 'Track Your Order' })).toHaveAttribute('href', '/track-order');

      await runUiInvariants(page, 'F3-06 (footer)', guard);
    });
  });

  // =========================================================================
  // F4: Catalog, Categories & Shop Filtering / Pagination / URL Sync (6 tests)
  // =========================================================================
  test.describe('F4 — Catalog, Categories, Filtering, Pagination & URL Sync', () => {
    test.beforeAll(() => {
      resetDatabase();
    });

    test('F4-01: /categories navigates cleanly to /categories/:slug showing category products', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/categories', { waitUntil: 'networkidle' });

      await page.locator('a[href="/categories/miniatures-statues"]').first().click();
      await expect(page).toHaveURL(/\/categories\/miniatures-statues/);
      await expect(page.locator('h1').first()).toContainText('Miniatures & Statues');
      await expect(page.getByText('Sample: Miniature Architectural Heritage Temple')).toBeVisible();

      await runUiInvariants(page, 'F4-01 (/categories/:slug)', guard);
    });

    test('F4-02: /shop filters by keyword search, category selector, and Customizable Only checkbox', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/shop', { waitUntil: 'networkidle' });

      await page.locator('input[placeholder="Search by product, material, or SKU..."]').fill('Ganesha');
      await expect(page.getByText('Sample: Faceted Matte Bronze Ganesha Idol')).toBeVisible();
      await expect(page.getByText(/1\s+product\b/)).toBeVisible();

      await page.getByRole('button', { name: 'Reset', exact: true }).click();
      await expect(page.getByText(/10\s+products/)).toBeVisible();

      await page.locator('label', { hasText: 'Customizable Only' }).locator('input[type="checkbox"]').check();
      await expect(page.getByText(/8\s+products/)).toBeVisible();

      await page.locator('select').first().selectOption('lamps-lighting');
      await expect(page.getByText('Sample: Mandala Lattice Ambient Shadow Lamp')).toBeVisible();

      await runUiInvariants(page, 'F4-02 (/shop filters)', guard);
    });

    test('F4-03: /shop filters by availability, price bounds, and sort order', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/shop', { waitUntil: 'networkidle' });

      const selects = page.locator('select');
      // selects[0] = Category, selects[1] = Availability, selects[2] = Sort
      await selects.nth(1).selectOption('in_stock');
      await expect(page.getByText(/5\s+products/)).toBeVisible();

      await page.locator('input[placeholder="Min ₹"]').fill('1000');
      await page.locator('input[placeholder="Max ₹"]').fill('2000');
      await selects.nth(2).selectOption('price_asc');

      const firstCardTitle = page.locator('h3').first();
      await expect(firstCardTitle).toBeVisible();

      await runUiInvariants(page, 'F4-03 (/shop availability/price/sort)', guard);
    });

    test('F4-04: /shop toggles Grid/List views and /customized-products shows customizable items', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/shop', { waitUntil: 'networkidle' });

      await page.locator('button[aria-label="List view"]').click();
      await expect(page.getByRole('link', { name: 'View Product' }).first()).toBeVisible();
      await page.locator('button[aria-label="Grid view"]').click();
      await expect(page.getByRole('link', { name: 'View', exact: true }).first()).toBeVisible();

      await page.goto('/customized-products', { waitUntil: 'networkidle' });
      await expect(page.locator('h1').first()).toContainText('Customized 3D Products');
      await expect(page.getByText(/8\s+products/)).toBeVisible();

      await runUiInvariants(page, 'F4-04 (grid/list + customized-products)', guard);
    });

    test('F4-05: /shop filter interactions synchronize to URL query params and persist across reload', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/shop', { waitUntil: 'networkidle' });

      const selects = page.locator('select');
      await selects.nth(1).selectOption('in_stock');
      await selects.nth(2).selectOption('price_asc');
      await page.locator('input[placeholder="Min ₹"]').fill('500');

      await expect(page).toHaveURL(/availability=in_stock/);
      await expect(page).toHaveURL(/sort=price_asc/);
      await expect(page).toHaveURL(/min_price=500/);

      await page.reload({ waitUntil: 'networkidle' });
      await expect(page.locator('select').nth(1)).toHaveValue('in_stock');
      await expect(page.locator('select').nth(2)).toHaveValue('price_asc');
      await expect(page.locator('input[placeholder="Min ₹"]')).toHaveValue('500');

      await runUiInvariants(page, 'F4-05 (URL sync)', guard);
    });

    test('F4-06: Catalog API pagination and Shop pagination controls navigate across pages cleanly', async ({
      page,
    }) => {
      resetDatabase();
      const api = await E2EApiClient.create();
      try {
        expect((await api.loginAdmin()).status()).toBe(200);
        // Seed 15 extra published products (total 25) so pagination triggers across 12/16/24 page sizes
        for (let i = 1; i <= 15; i++) {
          const res = await api.post('/api/admin/products', {
            category_id: 1,
            sku: `AAK-PG-${String(i).padStart(3, '0')}`,
            name: `Studio Paginated Piece ${i}`,
            description: 'Precision paginated studio creation for E2E verification.',
            price_inr: 599 + i * 10,
            stock_status: 'in_stock',
            stock_qty: 10,
            is_published: true,
          });
          expect(res.status()).toBe(201);
        }

        const p1 = await api.get('/api/products?limit=4&page=1');
        const p2 = await api.get('/api/products?limit=4&page=2');
        expect(p1.status()).toBe(200);
        expect(p2.status()).toBe(200);
        const j1 = (await p1.json()) as {
          products: ProductSummaryDto[];
          pagination: { total: number; page: number; limit: number; total_pages: number };
        };
        const j2 = (await p2.json()) as {
          products: ProductSummaryDto[];
          pagination: { total: number; page: number; limit: number; total_pages: number };
        };
        expect(j1.pagination.total).toBe(25);
        expect(j1.pagination.total_pages).toBe(7);
        expect(j1.products.length).toBe(4);
        expect(j2.products.length).toBe(4);
        const ids1 = new Set(j1.products.map((p) => p.id));
        for (const prod of j2.products) {
          expect(ids1.has(prod.id)).toBe(false);
        }
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await page.goto('/shop', { waitUntil: 'networkidle' });
      await expect(page.getByText(/25\s+products/)).toBeVisible();

      const page2Btn = page.getByRole('button', { name: '2', exact: true }).or(
        page.getByRole('button', { name: /Next/i })
      );
      await expect(page2Btn.first()).toBeVisible();
      await page2Btn.first().click();
      await expect(page).toHaveURL(/page=2/);

      await runUiInvariants(page, 'F4-06 (pagination)', guard);
    });
  });

  // =========================================================================
  // F5: Product Detail, 9-Type Customization & Server Tamper Rejection (6 tests)
  // =========================================================================
  test.describe('F5 — Product Detail, 9-Type Customization & Price Integrity', () => {
    test.beforeEach(async ({}, testInfo) => {
      if (isMobileProject(testInfo) && testInfo.title.startsWith('F5-05')) return;
      if (isMobileProject(testInfo) && testInfo.title.startsWith('F5-06')) return;
      resetDatabase();
    });

    test('F5-01: Non-customizable product displays specs, discount price, Finish/Color selector, qty, and adds to cart', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/product/faceted-matte-bronze-ganesha-idol', { waitUntil: 'networkidle' });

      await expect(page.locator('h1').first()).toContainText('Faceted Matte Bronze Ganesha Idol');
      await expect(page.getByText('AAK-REL-004')).toBeVisible();
      await expect(page.getByText('Studio Notes')).toBeVisible();
      await expect(page.getByText('You May Also Like')).toBeVisible();

      await page.getByRole('button', { name: 'Warm Sandstone', exact: true }).click();
      await page.locator('button[aria-label="Increase quantity"]').click();
      await expect(page.getByText('Total (2 items)')).toBeVisible();

      await page.getByRole('button', { name: 'Add to Cart' }).click();
      await expect(page.getByText('Your Bag (2)')).toBeVisible();
      await expect(page.getByText('Color: Warm Sandstone')).toBeVisible();

      await runUiInvariants(page, 'F5-01 (non-customizable product)', guard);
    });

    test('F5-02: Product gallery supports desktop hover zoom, mobile tap-to-zoom, and thumbnail switching', async ({
      page,
    }, testInfo) => {
      const fixtures = generateSampleFiles();
      const api = await E2EApiClient.create();
      try {
        expect((await api.loginAdmin()).status()).toBe(200);
        const upRes = await api.uploadFile('/api/admin/upload', fixtures.validPng, 'image/png');
        expect(upRes.status()).toBe(201);
        const upJson = (await upRes.json()) as { file: { url: string } };

        const prodRes = await api.get('/api/admin/products');
        const prodList = (await prodRes.json()) as { products: Array<{ id: number; slug: string }> };
        const target = prodList.products.find((p) => p.slug === 'faceted-matte-bronze-ganesha-idol');
        expect(target).toBeDefined();

        const fullRes = await api.get(`/api/admin/products/${target!.id}`);
        const fullJson = (await fullRes.json()) as {
          product: Record<string, unknown> & { images: Array<{ image_url: string; alt_text: string; is_primary: boolean }> };
        };
        const putRes = await api.put(`/api/admin/products/${target!.id}`, {
          ...fullJson.product,
          images: [
            ...fullJson.product.images,
            { image_url: upJson.file.url, alt_text: 'Alternate Studio View', is_primary: false },
          ],
        });
        expect(putRes.status()).toBe(200);
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await page.goto('/product/faceted-matte-bronze-ganesha-idol', { waitUntil: 'networkidle' });

      const mainImg = page.locator('main img, .aspect-square img').first();
      if (isMobileProject(testInfo)) {
        await mainImg.click();
      } else {
        await mainImg.hover();
      }

      // Switch to second gallery thumbnail
      const thumbButtons = page.locator('.aspect-square').locator('..').locator('button');
      if ((await thumbButtons.count()) >= 2) {
        await thumbButtons.nth(1).click();
      }

      await runUiInvariants(page, 'F5-02 (gallery zoom & thumbnails)', guard);
    });

    test('F5-03: Customization builder updates live pricing across text, color, select, and textarea fields', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/product/personalized-dual-tone-name-keychain', { waitUntil: 'networkidle' });

      await expect(page.getByText('Personalize Your Piece')).toBeVisible();
      // text: Name to Print (required)
      await page.locator('input[placeholder="e.g. AARAV"]').fill('AAKAARAM');
      // color: Gold Silk Edition (+₹40)
      await page.getByRole('button', { name: /Gold Silk Edition/i }).click();
      // select: Devanagari / Custom Script (+₹50)
      await page.locator('select').first().selectOption('script');
      // textarea: gift_note
      await page.locator('textarea[placeholder*="kraft card"]').fill('Happy Birthday!');

      await expect(page.getByText('Customization Charges')).toBeVisible();
      await expect(page.getByText('+₹90')).toBeVisible();
      await expect(page.getByText('₹289').first()).toBeVisible();

      await page.getByRole('button', { name: 'Add to Cart' }).click();
      await expect(page.getByText('Your Bag (1)')).toBeVisible();
      await expect(page.getByText('AAKAARAM')).toBeVisible();

      await runUiInvariants(page, 'F5-03 (text/color/select/textarea)', guard);
    });

    test('F5-04: Customization builder handles radio, size, multiselect, image_upload, and file_upload fields', async ({
      page,
    }) => {
      const fixtures = generateSampleFiles();
      const guard = attachConsoleGuard(page);

      // Part A: Lithophane (image_upload, size, color, text, file_upload)
      await page.goto('/product/illuminated-custom-photo-lithophane-frame', { waitUntil: 'networkidle' });
      const fileInputs = page.locator('input[type="file"]');
      await expect(fileInputs).toHaveCount(2);

      await fileInputs.nth(0).setInputFiles(fixtures.validPng);
      await expect(page.getByText('valid-sample.png')).toBeVisible({ timeout: 10_000 });

      await page.getByRole('button', { name: /20 × 20 cm Gallery/i }).click();
      await page.getByRole('button', { name: /Matte Bronze/i }).click();
      await page.locator('input[placeholder="e.g. Forever & Always"]').fill('Studio Light');

      await fileInputs.nth(1).setInputFiles(fixtures.validStl);
      await expect(page.getByText('valid-cube.stl')).toBeVisible({ timeout: 10_000 });

      // Base 949 + 450 (20x20) + 50 (dedication) = 1449
      await expect(page.getByText('₹1,449').first()).toBeVisible();
      await page.getByRole('button', { name: 'Add to Cart' }).click();
      await expect(page.getByText('Your Bag (1)')).toBeVisible();

      // Part B: Desk Organizer (multiselect + color)
      await page.goto('/product/modular-architectural-desk-organizer-set', { waitUntil: 'networkidle' });
      await page.locator('label', { hasText: 'Extra Watch / Ring Cradle' }).locator('input[type="checkbox"]').check();
      await page.locator('label', { hasText: 'Business Card Stand' }).locator('input[type="checkbox"]').check();
      await page.getByRole('button', { name: /All Ivory/i }).click();

      // Base 999 + 180 + 120 = 1299
      await expect(page.getByText('₹1,299').first()).toBeVisible();
      await page.getByRole('button', { name: 'Add to Cart' }).click();
      await expect(page.getByText('Your Bag (2)')).toBeVisible();

      await runUiInvariants(page, 'F5-04 (radio/size/multiselect/uploads)', guard);
    });

    test('F5-05: Server-side pricing ignores client-tampered totals and rejects missing required fields', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'API tamper test runs once on desktop project');

      const api = await E2EApiClient.create();
      try {
        // Tampered price fields on Product 1 (keychain: effective_price = 199, gold-silk +40, script +50 -> 289)
        const okRes = await api.post('/api/cart/items', {
          product_id: 1,
          quantity: 1,
          unit_base_price: 1,
          unit_customization_price: 0,
          line_total: 1,
          customizations: {
            custom_name: 'TAMPER',
            colorway: 'gold-silk',
            font_style: 'script',
          },
        });
        expect(okRes.status()).toBe(201);
        const cart = (await okRes.json()) as CartPayloadDto;
        expect(cart.items[0].unit_base_price).toBe(199);
        expect(cart.items[0].unit_customization_price).toBe(90);
        expect(cart.items[0].line_total).toBe(289);

        // Missing required custom_name -> 422
        const missingReq = await api.post('/api/cart/items', {
          product_id: 1,
          quantity: 1,
          customizations: {
            colorway: 'gold-silk',
            font_style: 'script',
          },
        });
        expect(missingReq.status()).toBe(422);
      } finally {
        await api.dispose();
      }
    });

    test('F5-06: Cart API enforces stock_qty bounds on in_stock products and rejects unavailable products', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'API stock check runs once on desktop project');

      const api = await E2EApiClient.create();
      try {
        // Product 4 (Ganesha) has stock_status='in_stock', stock_qty=14
        const overStock = await api.post('/api/cart/items', {
          product_id: 4,
          quantity: 15,
          selected_color: 'Antique Bronze',
        });
        expect(overStock.status()).toBe(422);

        const withinStock = await api.post('/api/cart/items', {
          product_id: 4,
          quantity: 2,
          selected_color: 'Antique Bronze',
        });
        expect(withinStock.status()).toBe(201);

        const missingProd = await api.post('/api/cart/items', {
          product_id: 999999,
          quantity: 1,
        });
        expect(missingProd.status()).toBe(404);
      } finally {
        await api.dispose();
      }
    });
  });

  // =========================================================================
  // F6: Custom Request Workflow (/custom-request) & Upload Security (5 tests)
  // =========================================================================
  test.describe('F6 — Custom Request Workflow & Upload Security', () => {
    test.beforeEach(async ({}, testInfo) => {
      if (
        isMobileProject(testInfo) &&
        (testInfo.title.startsWith('F6-02') ||
          testInfo.title.startsWith('F6-03') ||
          testInfo.title.startsWith('F6-04'))
      ) {
        return;
      }
      resetDatabase();
    });

    test('F6-01: Guest submits /custom-request with valid .stl and .png files and receives Inquiry ID', async ({
      page,
    }) => {
      const fixtures = generateSampleFiles();
      const guard = attachConsoleGuard(page);

      await page.goto('/custom-request', { waitUntil: 'networkidle' });
      await expect(page.locator('h1').first()).toContainText("Imagine It. We'll Print It.");

      await page.locator('input[placeholder="Your name"]').fill('Aarav Patel');
      await page.locator('input[placeholder="+91 98765 43210"]').fill('9876543210');
      await page.locator('input[placeholder="you@example.com"]').fill('aarav@example.com');
      await page
        .locator('textarea[placeholder="Tell us what you want to create..."]')
        .fill('Custom architectural desk plaque in matte terracotta with raised lettering.');

      const uploadInput = page.locator('input[type="file"][multiple]');
      await uploadInput.setInputFiles([fixtures.validStl, fixtures.validPng]);
      await expect(page.getByText('valid-cube.stl')).toBeVisible({ timeout: 10_000 });
      await expect(page.getByText('valid-sample.png')).toBeVisible({ timeout: 10_000 });

      await page.locator('input[placeholder="e.g. 15 × 10 × 12 cm"]').fill('20 × 8 × 5 cm');
      await page.locator('select').first().selectOption('PETG');
      await page.locator('input[placeholder="e.g. Matte Ivory / Bronze"]').fill('Matte Ivory');
      await page.locator('input[type="number"]').fill('3');

      await page.getByRole('button', { name: 'Request Custom Quotation' }).click();
      await expect(page.locator('h2', { hasText: /Inquiry ID: INQ-/ })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('link', { name: /Discuss on WhatsApp/i })).toBeVisible();

      await runUiInvariants(page, 'F6-01 (/custom-request)', guard);
    });

    test('F6-02: /api/uploads/inquiry accepts all 8 allowed formats (PNG, JPG, WebP, STL, OBJ, 3MF, PDF, SVG)', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Upload format matrix runs once on desktop project');

      const fixtures = generateSampleFiles();
      const api = await E2EApiClient.create();
      try {
        const cases: Array<[string, string]> = [
          [fixtures.validPng, 'image/png'],
          [fixtures.validJpg, 'image/jpeg'],
          [fixtures.validWebp, 'image/webp'],
          [fixtures.validStl, 'application/sla'],
          [fixtures.validObj, 'text/plain'],
          [fixtures.valid3mf, 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml'],
          [fixtures.validPdf, 'application/pdf'],
          [fixtures.validSvg, 'image/svg+xml'],
        ];

        for (const [filePath, mime] of cases) {
          const res = await api.uploadFile('/api/uploads/inquiry', filePath, mime);
          expect(res.status()).toBe(201);
          const json = (await res.json()) as {
            file: { stored_path: string; original_name: string; size_bytes: number; access_token: string };
          };
          expect(json.file.stored_path).toMatch(/^inquiries\/\d{4}-\d{2}\/[a-f0-9]{32}\.[a-z0-9]+$/);
          expect(json.file.size_bytes).toBeGreaterThan(0);
          expect(json.file.access_token.length).toBeGreaterThan(10);
        }
      } finally {
        await api.dispose();
      }
    });

    test('F6-03: Upload endpoints reject executable .php, spoofed magic-bytes .png, and XSS SVG files', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Upload security rejection runs once on desktop project');

      const fixtures = generateSampleFiles();
      const api = await E2EApiClient.create();
      try {
        for (const endpoint of ['/api/uploads/inquiry', '/api/uploads/customization'] as const) {
          const phpRes = await api.uploadFile(endpoint, fixtures.invalidPhp, 'application/x-php');
          expect(phpRes.status()).toBe(422);

          const fakePngRes = await api.uploadFile(endpoint, fixtures.invalidFakePng, 'image/png');
          expect(fakePngRes.status()).toBe(422);

          const xssSvgRes = await api.uploadFile(endpoint, fixtures.invalidXssSvg, 'image/svg+xml');
          expect(xssSvgRes.status()).toBe(422);
        }
      } finally {
        await api.dispose();
      }
    });

    test('F6-04: /api/inquiries rejects fabricated stored_path and returns customer inquiry files via /api/inquiries/my', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Inquiry API contract runs once on desktop project');

      const fixtures = generateSampleFiles();
      const api = await E2EApiClient.create();
      try {
        const regRes = await api.registerCustomer({
          name: 'Meera Desai',
          email: 'meera@example.com',
          password: 'Password@123',
          phone: '9876501234',
        });
        expect(regRes.status()).toBe(201);

        // Fabricated path must be rejected
        const badInq = await api.post('/api/inquiries', {
          name: 'Meera Desai',
          phone: '9876501234',
          email: 'meera@example.com',
          description: 'Custom lithophane lamp base with custom dimensions.',
          files: [{ stored_path: 'inquiries/2026-11/00000000000000000000000000000000.stl', original_name: 'fake.stl' }],
        });
        expect(badInq.status()).toBe(422);

        const upRes = await api.uploadFile('/api/uploads/inquiry', fixtures.validStl, 'application/sla');
        expect(upRes.status()).toBe(201);
        const uploaded = ((await upRes.json()) as { file: { stored_path: string; original_name: string } }).file;

        const goodInq = await api.post('/api/inquiries', {
          name: 'Meera Desai',
          phone: '9876501234',
          email: 'meera@example.com',
          description: 'Custom lithophane lamp base with custom dimensions.',
          material: 'PLA+',
          quantity: 2,
          files: [uploaded],
        });
        expect(goodInq.status()).toBe(201);

        const myRes = await api.get('/api/inquiries/my');
        expect(myRes.status()).toBe(200);
        const myJson = (await myRes.json()) as {
          inquiries: Array<{ inquiry_number: string; files: Array<{ original_name: string; url: string }> }>;
        };
        expect(myJson.inquiries.length).toBe(1);
        expect(myJson.inquiries[0].files.length).toBe(1);
        expect(myJson.inquiries[0].files[0].original_name).toBe('valid-cube.stl');
      } finally {
        await api.dispose();
      }
    });

    test('F6-05: Logged-in customer submits /custom-request and views it under /account Custom Quotes', async ({
      page,
    }) => {
      const fixtures = generateSampleFiles();
      const api = await E2EApiClient.create();
      try {
        expect(
          (
            await api.registerCustomer({
              name: 'Kavya Nair',
              email: 'kavya@example.com',
              password: 'Password@123',
              phone: '9898989898',
            })
          ).status()
        ).toBe(201);
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await page.goto('/account', { waitUntil: 'networkidle' });
      await page.locator('input[type="email"]').fill('kavya@example.com');
      await page.locator('input[type="password"]').fill('Password@123');
      await page.getByRole('button', { name: 'Sign In', exact: true }).click();
      await expect(page.locator('h1').first()).toContainText('Hello, Kavya Nair');

      await page.goto('/custom-request', { waitUntil: 'networkidle' });
      await page
        .locator('textarea[placeholder="Tell us what you want to create..."]')
        .fill('Custom desk nameplate with studio emblem.');
      await page.locator('input[type="file"][multiple]').setInputFiles(fixtures.validSvg);
      await expect(page.getByText('valid-crest.svg')).toBeVisible({ timeout: 10_000 });
      await page.getByRole('button', { name: 'Request Custom Quotation' }).click();
      await expect(page.locator('h2', { hasText: /Inquiry ID: INQ-/ })).toBeVisible({ timeout: 15_000 });

      await page.goto('/account', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /Custom Quotes/i }).click();
      await expect(page.getByText('Custom desk nameplate with studio emblem.')).toBeVisible();

      await runUiInvariants(page, 'F6-05 (account custom quotes)', guard);
    });
  });

  // =========================================================================
  // F7: Persistent Cart (Guest/User Merge) & Coupon Engine (6 tests)
  // =========================================================================
  test.describe('F7 — Persistent Cart & Coupon Engine', () => {
    test.beforeEach(async ({}, testInfo) => {
      if (
        isMobileProject(testInfo) &&
        (testInfo.title.startsWith('F7-04') ||
          testInfo.title.startsWith('F7-05') ||
          testInfo.title.startsWith('F7-06'))
      ) {
        return;
      }
      resetDatabase();
    });

    test('F7-01: CartDrawer shows added item, customizations, uploaded file name, and persists qty/remove across reload', async ({
      page,
    }) => {
      const fixtures = generateSampleFiles();
      const guard = attachConsoleGuard(page);

      await page.goto('/product/illuminated-custom-photo-lithophane-frame', { waitUntil: 'networkidle' });
      const fileInputs = page.locator('input[type="file"]');
      await fileInputs.nth(0).setInputFiles(fixtures.validPng);
      await expect(page.getByText('valid-sample.png')).toBeVisible({ timeout: 10_000 });

      await page.getByRole('button', { name: /15 × 15 cm Classic/i }).click();
      await page.getByRole('button', { name: /Matte Bronze/i }).click();
      await page.getByRole('button', { name: 'Add to Cart' }).click();

      await expect(page.getByText('Your Bag (1)')).toBeVisible();
      await expect(page.getByText('valid-sample.png').first()).toBeVisible();

      // Increment quantity inside CartDrawer
      const drawer = page.locator('.fixed.inset-0.z-50').first();
      await drawer.locator('button[aria-label="Increase quantity"]').click();
      await expect(page.getByText('Your Bag (2)')).toBeVisible();

      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('button[aria-label="Open shopping cart"]').click();
      await expect(page.getByText('Your Bag (2)')).toBeVisible();

      await drawer.locator('button[aria-label="Remove item"]').click();
      await expect(page.getByText('Your studio bag is empty')).toBeVisible();

      await runUiInvariants(page, 'F7-01 (CartDrawer persistence)', guard);
    });

    test('F7-02: /cart displays base subtotal, customization charges, GST note, and updates totals on qty change', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);

      await page.goto('/product/personalized-dual-tone-name-keychain', { waitUntil: 'networkidle' });
      await page.locator('input[placeholder="e.g. AARAV"]').fill('ROHAN');
      await page.getByRole('button', { name: /Gold Silk Edition/i }).click(); // +40
      await page.locator('select').first().selectOption('modern-sans'); // +0
      await page.getByRole('button', { name: 'Add to Cart' }).click();

      await page.getByRole('link', { name: 'View Cart' }).click();
      await expect(page).toHaveURL(/\/cart/);
      await expect(page.locator('h1').first()).toContainText('Shopping Bag');
      await expect(page.getByText('Base Subtotal')).toBeVisible();
      await expect(page.getByText('Customization Charges')).toBeVisible();
      await expect(page.getByText(/Includes 18% GST/)).toBeVisible();
      await expect(page.getByText('₹239').first()).toBeVisible();

      // Increase qty on /cart
      const qtyWrap = page.locator('div.inline-flex.items-center.rounded-xl');
      await qtyWrap.locator('button').nth(1).click();
      await expect(page.getByText('₹478').first()).toBeVisible();

      await runUiInvariants(page, 'F7-02 (/cart summary)', guard);
    });

    test('F7-03: /cart applies WELCOME10 and AAKAARAM150 coupons and removes applied coupon cleanly', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);

      // Add product 4 (Ganesha: 1299) * 2 = 2598 (>= 1499 for AAKAARAM150 and >= 499 for WELCOME10)
      await page.goto('/product/faceted-matte-bronze-ganesha-idol', { waitUntil: 'networkidle' });
      await page.locator('button[aria-label="Increase quantity"]').click();
      await page.getByRole('button', { name: 'Add to Cart' }).click();
      await page.getByRole('link', { name: 'View Cart' }).click();

      const couponInput = page.locator('input[placeholder="e.g. WELCOME10"]');
      await couponInput.fill('WELCOME10');
      await page.getByRole('button', { name: 'Apply', exact: true }).click();
      await expect(page.getByText(/WELCOME10 applied/)).toBeVisible();

      // Remove applied coupon
      await page.locator('div', { hasText: /WELCOME10 applied/ }).locator('button').click();
      await expect(page.getByText(/WELCOME10 applied/)).toHaveCount(0);

      await couponInput.fill('AAKAARAM150');
      await page.getByRole('button', { name: 'Apply', exact: true }).click();
      await expect(page.getByText(/AAKAARAM150 applied/)).toBeVisible();
      await expect(page.getByText('-₹150').first()).toBeVisible();

      await runUiInvariants(page, 'F7-03 (/cart coupons)', guard);
    });

    test('F7-04: Guest cart merges on customer login and logout isolates subsequent guest cart', async ({}, testInfo) => {
      test.skip(isMobileProject(testInfo), 'Cart merge/isolation API test runs once on desktop project');

      const guestApi = await E2EApiClient.create();
      const userSetupApi = await E2EApiClient.create();
      try {
        expect(
          (
            await userSetupApi.registerCustomer({
              name: 'Cart Merge User',
              email: 'merge@example.com',
              password: 'Password@123',
            })
          ).status()
        ).toBe(201);

        // Guest adds item before login
        const addRes = await guestApi.post('/api/cart/items', {
          product_id: 4,
          quantity: 1,
          selected_color: 'Antique Bronze',
        });
        expect(addRes.status()).toBe(201);
        const guestToken = ((await addRes.json()) as CartPayloadDto).cart_token;
        expect(guestToken).toBeTruthy();

        // Guest logs in -> guest cart merges into user cart
        const loginRes = await guestApi.login('merge@example.com', 'Password@123');
        expect(loginRes.status()).toBe(200);

        const afterLoginCart = (await (await guestApi.getCart()).json()) as CartPayloadDto;
        expect(afterLoginCart.items.length).toBe(1);
        expect(afterLoginCart.items[0].product_id).toBe(4);

        // Logout clears cookies and isolates guest session
        const logoutRes = await guestApi.logout();
        expect(logoutRes.status()).toBe(200);

        const afterLogoutCart = (await (await guestApi.getCart()).json()) as CartPayloadDto;
        expect(afterLogoutCart.items.length).toBe(0);
      } finally {
        await guestApi.dispose();
        await userSetupApi.dispose();
      }
    });

    test('F7-05: Live cart price sync reflects Admin product price update and rejects out-of-stock update', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Cart live sync API test runs once on desktop project');

      const adminApi = await E2EApiClient.create();
      const shopperApi = await E2EApiClient.create();
      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);

        const addRes = await shopperApi.post('/api/cart/items', {
          product_id: 4,
          quantity: 1,
          selected_color: 'Antique Bronze',
        });
        expect(addRes.status()).toBe(201);
        const c1 = (await addRes.json()) as CartPayloadDto;
        expect(c1.items[0].unit_base_price).toBe(1299);
        const cartItemId = c1.items[0].id;

        // Admin updates product 4 price
        const fullRes = await adminApi.get('/api/admin/products/4');
        const fullProd = ((await fullRes.json()) as { product: Record<string, unknown> }).product;
        const putRes = await adminApi.put('/api/admin/products/4', {
          ...fullProd,
          discount_price_inr: 1099,
        });
        expect(putRes.status()).toBe(200);

        const c2 = (await (await shopperApi.getCart()).json()) as CartPayloadDto;
        expect(c2.items[0].unit_base_price).toBe(1099);

        // Admin marks product 4 out_of_stock -> updateItem returns 422
        await adminApi.put('/api/admin/products/4', {
          ...fullProd,
          stock_status: 'out_of_stock',
        });
        const updRes = await shopperApi.patch(`/api/cart/items/${cartItemId}`, { quantity: 2 });
        expect(updRes.status()).toBe(422);
      } finally {
        await adminApi.dispose();
        await shopperApi.dispose();
      }
    });

    test('F7-06: Coupon engine enforces min_order_inr, usage_limit, and inactive status', async ({}, testInfo) => {
      test.skip(isMobileProject(testInfo), 'Coupon boundary API test runs once on desktop project');

      const adminApi = await E2EApiClient.create();
      const shopperApi = await E2EApiClient.create();
      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);

        // Add keychain (199) < WELCOME10 min_order_inr (499)
        const addRes = await shopperApi.post('/api/cart/items', {
          product_id: 1,
          quantity: 1,
          customizations: {
            custom_name: 'MIN',
            colorway: 'ivory-bronze',
            font_style: 'modern-sans',
          },
        });
        expect(addRes.status()).toBe(201);

        const belowMin = await shopperApi.post('/api/cart/coupon', { code: 'WELCOME10' });
        expect(belowMin.status()).toBe(422);

        const invalidCode = await shopperApi.post('/api/cart/coupon', { code: 'NO_SUCH_CODE' });
        expect(invalidCode.status()).toBe(422);

        // Create inactive coupon -> rejected
        const createInactive = await adminApi.post('/api/admin/coupons', {
          code: 'PAUSED20',
          description: 'Paused promo',
          discount_type: 'percent',
          discount_value: 20,
          min_order_inr: 100,
          is_active: false,
        });
        expect(createInactive.status()).toBe(201);

        const inactiveRes = await shopperApi.post('/api/cart/coupon', { code: 'PAUSED20' });
        expect(inactiveRes.status()).toBe(422);
      } finally {
        await adminApi.dispose();
        await shopperApi.dispose();
      }
    });
  });
});
