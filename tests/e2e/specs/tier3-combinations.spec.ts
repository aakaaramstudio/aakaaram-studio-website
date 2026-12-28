import { expect, test, type Locator, type Page } from '@playwright/test';
import { E2EApiClient } from '../helpers/api';
import {
  assertNoBrokenImages,
  assertNoHorizontalOverflow,
  attachConsoleGuard,
} from '../helpers/console-guard';
import { ADMIN_EMAIL, ADMIN_PASSWORD, resetDatabase } from '../helpers/db';
import { generateSampleFiles } from '../helpers/sample-files';

function inputAfterLabel(scope: Locator | Page, exactLabel: string): Locator {
  return scope.locator(`div:has(> label:text-is("${exactLabel}"))`).locator('input, textarea, select').first();
}

async function signInAdminUi(page: Page): Promise<void> {
  await page.goto('/admin', { waitUntil: 'networkidle' });
  await expect(page.locator('h1').first()).toContainText('Administrator Sign In');
  await page.locator('input[type="email"]').fill(ADMIN_EMAIL);
  await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Enter Admin Dashboard' }).click();
  await expect(page.locator('h1').first()).toContainText('Overview', { timeout: 15_000 });
}

async function signOutAdminUi(page: Page): Promise<void> {
  const signOutBtn = page.getByRole('button', { name: 'Sign Out' });
  const logoutPromise = page.waitForResponse(
    (res) => res.url().includes('/api/auth/logout') && res.request().method() === 'POST'
  );
  await signOutBtn.click();
  await logoutPromise;
  await expect(page.locator('h1').first()).toContainText('Administrator Sign In');
}

async function fillCheckoutDelivery(
  page: Page,
  details: {
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    state: string;
    pin: string;
  }
): Promise<void> {
  await inputAfterLabel(page, 'Customer Name *').fill(details.name);
  await page.getByPlaceholder('+91 98765 43210').fill(details.phone);
  await inputAfterLabel(page, 'Email Address *').fill(details.email);
  await page.getByPlaceholder('House / Flat No., Building, Street').fill(details.address);
  await inputAfterLabel(page, 'City *').fill(details.city);
  await inputAfterLabel(page, 'State *').fill(details.state);
  await page.getByPlaceholder('380015').fill(details.pin);
}

async function assertUntouchedLogo(page: Page): Promise<void> {
  const logos = page.locator('img[src="/assets/aakaaram-logo.png"]');
  const count = await logos.count();
  expect(count).toBeGreaterThanOrEqual(1);

  let verified = false;
  for (let i = 0; i < count; i++) {
    const logo = logos.nth(i);
    if (!(await logo.isVisible())) continue;
    verified = true;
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
  expect(verified).toBe(true);
}

test.describe('Tier 3 — Pairwise Cross-Feature Combination Tests', () => {
  const fixtures = generateSampleFiles();

  test.beforeEach(async ({}, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop-chromium',
      'Tier 3 pairwise combinations run on desktop-chromium'
    );
    resetDatabase();
  });

  test('T3-01 (F4 + F5): Shop customizable filter + price_desc sort opens top personalized product with breadcrumb', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/shop', { waitUntil: 'networkidle' });

    const filterResp = page.waitForResponse(
      (res) =>
        res.url().includes('/api/products') &&
        res.url().includes('customizable=1') &&
        res.url().includes('sort=price_desc')
    );

    await page.getByLabel('Customizable Only').check();
    await page.locator('select').filter({ hasText: 'Sort: Newest' }).selectOption('price_desc');
    await filterResp;

    const firstHeading = page.locator('h3').first();
    await expect(firstHeading).toContainText('Sample: Bespoke Custom Family Figurine Sculpture');

    await firstHeading.click();
    await page.waitForURL('**/product/bespoke-custom-family-figurine-sculpture');

    await expect(page.locator('h1').first()).toContainText(
      'Sample: Bespoke Custom Family Figurine Sculpture'
    );
    await expect(page.getByRole('heading', { name: 'Personalize Your Piece' })).toBeVisible();
    await expect(page.locator('nav a[href="/categories/personalized-gifts"]')).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-01');
  });

  test('T3-02 (F5 + F7): Multi-select & text customization + non-customizable product + WELCOME10 coupon', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/product/modular-architectural-desk-organizer-set', {
      waitUntil: 'networkidle',
    });

    await page.getByLabel(/Extra Watch \/ Ring Cradle/i).check();
    await page.getByLabel(/Business Card Stand/i).check();
    await page.getByPlaceholder('e.g. R. SHARMA').fill('R. SHARMA');

    await expect(page.getByText('+₹380')).toBeVisible();
    await expect(page.getByText('₹1,379').first()).toBeVisible();

    await page.getByRole('button', { name: /Add to Cart/i }).click();
    await expect(page.getByRole('heading', { name: 'Your Bag (1)' })).toBeVisible();

    await page.goto('/product/faceted-matte-bronze-ganesha-idol', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Add to Cart/i }).click();
    await expect(page.getByRole('heading', { name: 'Your Bag (2)' })).toBeVisible();

    await page.getByRole('link', { name: 'View Cart', exact: true }).click();
    await page.waitForURL('**/cart');

    await expect(page.getByText('Sample: Modular Architectural Desk Organizer Set')).toBeVisible();
    await expect(page.getByText('Sample: Faceted Matte Bronze Ganesha Idol')).toBeVisible();
    await expect(page.getByText('₹2,678').first()).toBeVisible();
    await expect(page.getByText('FREE', { exact: true })).toBeVisible();

    await page.getByPlaceholder('e.g. WELCOME10').fill('WELCOME10');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();

    await expect(page.getByText(/WELCOME10 applied \(-₹267\.80?\)/)).toBeVisible();
    await expect(page.getByText(/₹2,410\.20?/)).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-02');
  });

  test('T3-03 (F5 + F7 + F10): Guest customization upload merges into newly registered customer cart', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/product/illuminated-custom-photo-lithophane-frame', {
      waitUntil: 'networkidle',
    });

    const uploadField = page
      .locator('div.space-y-2')
      .filter({ has: page.locator('label.studio-label', { hasText: 'Upload Your Photograph' }) });
    const uploadResp = page.waitForResponse(
      (res) => res.url().includes('/api/uploads/customization') && res.status() === 201
    );
    await uploadField.locator('input[type="file"]').setInputFiles(fixtures.validPng);
    await uploadResp;

    await expect(uploadField.getByText('valid-sample.png')).toBeVisible();
    await expect(uploadField.getByText('Replace File')).toBeVisible();

    await page.getByRole('button', { name: /Add to Cart/i }).click();
    await expect(page.getByRole('heading', { name: 'Your Bag (1)' })).toBeVisible();

    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Register', exact: true }).click();

    await inputAfterLabel(page, 'Full Name *').fill('Ananya Mehta');
    await page.getByPlaceholder('+91 98765 43210').fill('+91 98111 22334');
    await page.locator('form input[type="email"]').fill('ananya.t3@example.com');
    await page.locator('form input[type="password"]').fill('CustomerPass@123');
    await page.locator('form button[type="submit"]').click();

    await expect(page.locator('h1').first()).toContainText('Hello, Ananya Mehta', {
      timeout: 15_000,
    });

    await page.goto('/cart', { waitUntil: 'networkidle' });
    await expect(page.getByText('Sample: Illuminated Custom Photo Lithophane Frame')).toBeVisible();
    await expect(page.getByText('valid-sample.png')).toBeVisible();

    await page.locator('button[aria-label="Open shopping cart"]').click();
    await expect(page.getByRole('heading', { name: 'Your Bag (1)' })).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-03');
  });

  test('T3-04 (F7 + F8): WELCOME10 discount drops subtotal below ₹999 threshold and flips shipping from FREE to ₹79', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/product/modular-architectural-desk-organizer-set', {
      waitUntil: 'networkidle',
    });
    await page.getByPlaceholder('e.g. R. SHARMA').fill('A. PATEL');
    await expect(page.getByText('₹1,079').first()).toBeVisible();

    await page.getByRole('button', { name: /Add to Cart/i }).click();
    await expect(page.getByRole('heading', { name: 'Your Bag (1)' })).toBeVisible();

    await page.getByRole('link', { name: 'View Cart', exact: true }).click();
    await page.waitForURL('**/cart');

    await expect(page.getByText('FREE', { exact: true })).toBeVisible();
    await expect(page.getByText('₹1,079').first()).toBeVisible();

    await page.getByPlaceholder('e.g. WELCOME10').fill('WELCOME10');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();

    await expect(page.getByText(/WELCOME10 applied \(-₹107\.90?\)/)).toBeVisible();
    await expect(page.getByText('₹79', { exact: true })).toBeVisible();
    await expect(page.getByText(/Free shipping on orders above ₹999/)).toBeVisible();
    await expect(page.getByText(/₹1,050\.10?/).first()).toBeVisible();

    await page.getByRole('link', { name: /Proceed to Checkout/i }).click();
    await page.waitForURL('**/checkout');

    await expect(page.getByText('Discount (WELCOME10)')).toBeVisible();
    await expect(page.getByText('₹79', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Place Order.*1,050\.10?/ })).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-04');
  });

  test('T3-05 (F8 + F12): Admin payment settings toggle updates Checkout options and logs Manual UPI UTR', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await signInAdminUi(page);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.locator('h1').first()).toContainText('Settings');

    await page.getByLabel('Enable Cash on Delivery (COD)').uncheck();
    await page.getByLabel('Enable Manual UPI Transfer').check();
    await page.getByPlaceholder('Manual UPI ID (e.g. aakaaram@okaxis)').fill('studio@okicici');
    await page.getByLabel(/Enable Razorpay Gateway/i).check();

    const saveResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/settings') && res.request().method() === 'PUT'
    );
    await page.getByRole('button', { name: 'Save All Studio Settings' }).click();
    expect((await saveResp).status()).toBe(200);

    await signOutAdminUi(page);

    await page.goto('/product/faceted-matte-bronze-ganesha-idol', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Add to Cart/i }).click();
    await expect(page.getByRole('heading', { name: 'Your Bag (1)' })).toBeVisible();

    await page.getByRole('link', { name: 'Checkout', exact: true }).click();
    await page.waitForURL('**/checkout');

    await expect(page.getByText('Cash on Delivery (COD)')).toHaveCount(0);
    await expect(page.getByText('Direct UPI Transfer')).toBeVisible();
    await expect(page.getByText('studio@okicici')).toBeVisible();

    const rzpRadio = page
      .locator('label')
      .filter({ hasText: 'Razorpay Online Payment' })
      .locator('input[type="radio"]');
    await expect(rzpRadio).toBeEnabled();

    await page
      .locator('label')
      .filter({ hasText: 'Direct UPI Transfer' })
      .locator('input[type="radio"]')
      .check();
    await page.getByPlaceholder('Enter 12-digit UPI UTR / Reference Number').fill('412345678901');

    await fillCheckoutDelivery(page, {
      name: 'Vikram Desai',
      phone: '9825098765',
      email: 'vikram.upi@example.com',
      address: '18 CG Road',
      city: 'Ahmedabad',
      state: 'Gujarat',
      pin: '380009',
    });

    await page.getByRole('button', { name: /Place Order/i }).click();
    await page.waitForURL('**/order-confirmation/AAK-*');
    const orderNumber = new URL(page.url()).pathname.split('/').pop()!;
    expect(orderNumber).toMatch(/^AAK-\d{8}-[A-Z0-9]+$/);

    await signInAdminUi(page);
    await page.getByRole('button', { name: 'Orders', exact: true }).click();

    const orderRow = page.locator('tbody tr').filter({ hasText: orderNumber });
    await expect(orderRow).toBeVisible();
    await expect(orderRow.getByText('awaiting verification')).toBeVisible();

    await orderRow.getByRole('button', { name: 'Inspect & Update' }).click();
    await expect(page.getByText('UPI UTR: 412345678901')).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-05');
  });

  test('T3-06 (F8 + F9): Guest COD checkout links directly to public Track Order verification by mobile', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/product/helix-architectural-sculptural-vase', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Add to Cart/i }).click();
    await expect(page.getByRole('heading', { name: 'Your Bag (1)' })).toBeVisible();

    await page.getByRole('link', { name: 'Checkout', exact: true }).click();
    await page.waitForURL('**/checkout');

    await fillCheckoutDelivery(page, {
      name: 'Meera Shah',
      phone: '9825012345',
      email: 'meera.guest@example.com',
      address: '42 Studio Lane',
      city: 'Ahmedabad',
      state: 'Gujarat',
      pin: '380015',
    });

    await expect(
      page.locator('label').filter({ hasText: 'Cash on Delivery (COD)' }).locator('input[type="radio"]')
    ).toBeChecked();

    await page.getByRole('button', { name: /Place Order/i }).click();
    await page.waitForURL('**/order-confirmation/AAK-*');

    const orderNumber = new URL(page.url()).pathname.split('/').pop()!;
    expect(orderNumber).toMatch(/^AAK-\d{8}-[A-Z0-9]+$/);
    await expect(page.locator('h1').first()).toContainText('Thank You, Meera Shah!');
    await expect(page.getByText(`Your order ID is ${orderNumber}`)).toBeVisible();

    await page.goto('/track-order', { waitUntil: 'networkidle' });
    await page.getByPlaceholder('Order ID (e.g. AAK-20261129-ABCD)').fill(orderNumber);
    await page.getByPlaceholder('Email or Mobile Number').fill('9825012345');
    await page.getByRole('button', { name: 'Track', exact: true }).click();

    await expect(page.getByText(`Order #${orderNumber}`)).toBeVisible();
    await expect(page.getByText('Order Placed').first()).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-06');
  });

  test('T3-07 (F9 + F12): Admin multi-stage progression + courier tracking syncs to customer portal & public tracker', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    let orderNumber = '';

    const api = await E2EApiClient.create();
    try {
      const regRes = await api.registerCustomer({
        name: 'Priya Nair',
        email: 'priya.t3@example.com',
        password: 'CustomerPass@123',
        phone: '9876501234',
      });
      expect(regRes.status()).toBe(201);

      const addRes = await api.post('/api/cart/items', {
        product_id: 4,
        quantity: 1,
      });
      expect(addRes.status()).toBe(201);

      const orderRes = await api.post('/api/checkout/place-order', {
        customer_name: 'Priya Nair',
        customer_email: 'priya.t3@example.com',
        customer_phone: '9876501234',
        address_line1: '101 Satellite Road',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pin_code: '380015',
        country: 'India',
        payment_method: 'cod',
      });
      expect(orderRes.status()).toBe(201);
      const orderJson = (await orderRes.json()) as { order: { order_number: string } };
      orderNumber = orderJson.order.order_number;
    } finally {
      await api.dispose();
    }

    await signInAdminUi(page);
    await page.getByRole('button', { name: 'Orders', exact: true }).click();

    await page
      .locator('tbody tr')
      .filter({ hasText: orderNumber })
      .getByRole('button', { name: 'Inspect & Update' })
      .click();

    await inputAfterLabel(page, 'Order Status Stage').selectOption('printing_in_progress');
    await page.getByPlaceholder('Optional update note...').fill('SLA batch #14');
    const step1Resp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/orders/') && res.request().method() === 'PUT'
    );
    await page.getByRole('button', { name: 'Save Order Update' }).click();
    expect((await step1Resp).status()).toBe(200);

    await inputAfterLabel(page, 'Order Status Stage').selectOption('shipped');
    await page.getByPlaceholder('Delhivery / BlueDart').fill('BlueDart');
    await inputAfterLabel(page, 'Tracking Number').fill('BD998877');
    await page.getByPlaceholder('Optional update note...').fill('Dispatched via BlueDart');
    const step2Resp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/orders/') && res.request().method() === 'PUT'
    );
    await page.getByRole('button', { name: 'Save Order Update' }).click();
    expect((await step2Resp).status()).toBe(200);

    await page.goto('/admin', { waitUntil: 'networkidle' });
    await signOutAdminUi(page);

    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.locator('form input[type="email"]').fill('priya.t3@example.com');
    await page.locator('form input[type="password"]').fill('CustomerPass@123');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('h1').first()).toContainText('Hello, Priya Nair', { timeout: 15_000 });

    await page.getByRole('button', { name: 'Track & Invoice' }).click();
    await expect(page.getByText('Production & Dispatch Log')).toBeVisible();
    await expect(page.getByText('SLA batch #14')).toBeVisible();
    await expect(page.getByText('Shipped', { exact: true }).first()).toBeVisible();

    await page.goto('/track-order', { waitUntil: 'networkidle' });
    await page.getByPlaceholder('Order ID (e.g. AAK-20261129-ABCD)').fill(orderNumber);
    await page.getByPlaceholder('Email or Mobile Number').fill('priya.t3@example.com');
    await page.getByRole('button', { name: 'Track', exact: true }).click();

    await expect(page.getByText(`Order #${orderNumber}`)).toBeVisible();
    await expect(page.getByText('BlueDart • Tracking: BD998877')).toBeVisible();
    await expect(page.getByText('SLA batch #14')).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-07');
  });

  test('T3-08 (F6 + F10 + F12): Logged-in customer STL custom request -> Admin download & quote -> Customer portal sync', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Register', exact: true }).click();
    await inputAfterLabel(page, 'Full Name *').fill('Rohan Kulkarni');
    await page.getByPlaceholder('+91 98765 43210').fill('9898011223');
    await page.locator('form input[type="email"]').fill('rohan.t3@example.com');
    await page.locator('form input[type="password"]').fill('CustomerPass@123');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('h1').first()).toContainText('Hello, Rohan Kulkarni', {
      timeout: 15_000,
    });

    await page.goto('/custom-request', { waitUntil: 'networkidle' });
    await page
      .getByPlaceholder('Tell us what you want to create, how it will be used, and any critical details...')
      .fill('Custom articulated trophy base with engraved nameplate');

    const stlUploadResp = page.waitForResponse(
      (res) => res.url().includes('/api/uploads/inquiry') && res.status() === 201
    );
    await page.locator('input[type="file"][multiple]').setInputFiles(fixtures.validStl);
    await stlUploadResp;
    await expect(page.getByText('valid-cube.stl')).toBeVisible();

    await page.getByPlaceholder('e.g. 15 × 10 × 12 cm').fill('12 × 12 × 8 cm');
    await page.getByRole('button', { name: 'Request Custom Quotation' }).click();

    const inqHeading = page.locator('h2', { hasText: /Inquiry ID: INQ-/ });
    await expect(inqHeading).toBeVisible();
    const inquiryNumber = (await inqHeading.innerText()).replace('Inquiry ID:', '').trim();
    expect(inquiryNumber).toMatch(/^INQ-\d{8}-[A-Z0-9]+$/);

    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await expect(page.locator('h1').first()).toContainText('Welcome Back');

    await signInAdminUi(page);
    await page.getByRole('button', { name: 'Custom Quotes', exact: true }).click();

    const inqCard = page.locator('div.studio-card').filter({ hasText: inquiryNumber }).first();
    await expect(inqCard).toBeVisible();

    const downloadLink = inqCard.locator('a[href*="/api/files?path="]', {
      hasText: 'valid-cube.stl',
    });
    const fileHref = await downloadLink.getAttribute('href');
    expect(fileHref).toBeTruthy();
    const stlResp = await page.request.get(fileHref!);
    expect(stlResp.status()).toBe(200);
    expect(await stlResp.text()).toContain('solid aakaaram_e2e');

    await inqCard.locator('select').selectOption('quoted');
    await inqCard.locator('input[type="number"]').fill('3200');
    await inqCard.getByPlaceholder('Lead time, print notes...').fill('Includes matte finish');

    const quoteSaveResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/inquiries/') && res.request().method() === 'PUT'
    );
    await inqCard.getByRole('button', { name: 'Save Quote' }).click();
    expect((await quoteSaveResp).status()).toBe(200);

    await signOutAdminUi(page);

    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.locator('form input[type="email"]').fill('rohan.t3@example.com');
    await page.locator('form input[type="password"]').fill('CustomerPass@123');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('h1').first()).toContainText('Hello, Rohan Kulkarni', {
      timeout: 15_000,
    });

    await page.getByRole('button', { name: /^Custom Quotes/i }).click();
    const custInqCard = page.locator('div.studio-card').filter({ hasText: inquiryNumber });
    await expect(custInqCard).toBeVisible();
    await expect(custInqCard.getByText('quoted', { exact: true })).toBeVisible();
    await expect(custInqCard.getByText('Quote: ₹3,200')).toBeVisible();
    await expect(custInqCard.getByText('Studio Note: Includes matte finish')).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-08');
  });

  test('T3-09 (F5 + F12): Admin creates customizable product with priced fields -> live price propagates to Product & Cart', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await signInAdminUi(page);
    await page.getByRole('button', { name: 'Products', exact: true }).click();
    await page.getByRole('button', { name: 'Add Product' }).click();

    const modal = page
      .locator('form')
      .filter({ has: page.getByRole('button', { name: 'Save Product' }) });

    await inputAfterLabel(modal, 'Product Name *').fill('T3 Custom Plaque');
    await inputAfterLabel(modal, 'SKU *').fill('AAK-T3-900');
    await inputAfterLabel(modal, 'Price (INR ₹) *').fill('500');
    await inputAfterLabel(modal, 'Full Description *').fill(
      'Bespoke studio plaque with custom color and engraved name.'
    );

    const imgUploadResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/upload') && res.status() === 201
    );
    await modal.locator('input[type="file"][multiple]').setInputFiles(fixtures.validJpg);
    await imgUploadResp;

    await modal.getByLabel(/Enable Product Customization/i).check();

    const builder = modal
      .locator('div.rounded-2xl')
      .filter({ hasText: 'Customization Field Builder' });

    await builder.getByRole('button', { name: 'Add Field' }).click();
    const fieldRows = builder.locator('> div.rounded-xl');
    const row0 = fieldRows.nth(0);
    await row0.getByPlaceholder('Field Label (e.g. Custom Name)').fill('Finish Color');
    await row0.locator('select').selectOption('color');
    await row0.getByRole('button', { name: '+ Add Option' }).click();
    await row0.getByPlaceholder('Label', { exact: true }).fill('Ruby');
    await row0.getByPlaceholder('key', { exact: true }).fill('ruby');
    await row0.getByPlaceholder('#Hex', { exact: true }).fill('#9B1B30');
    await row0.getByPlaceholder('+₹', { exact: true }).fill('100');

    await builder.getByRole('button', { name: 'Add Field' }).click();
    const row1 = fieldRows.nth(1);
    await row1.getByPlaceholder('Field Label (e.g. Custom Name)').fill('Engraving');
    await row1.locator('select').selectOption('text');
    await row1.getByPlaceholder('+INR', { exact: true }).fill('50');

    const createProdResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/products') && res.request().method() === 'POST'
    );
    await modal.getByRole('button', { name: 'Save Product' }).click();
    const createdJson = (await (await createProdResp).json()) as {
      ok: boolean;
      product: { slug: string };
    };
    expect(createdJson.ok).toBe(true);
    const slug = createdJson.product.slug;

    await page.goto(`/product/${slug}`, { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toContainText('T3 Custom Plaque');

    await page.getByRole('button', { name: /Ruby/i }).click();
    const engravingWrapper = page
      .locator('div.space-y-2')
      .filter({ has: page.locator('label.studio-label', { hasText: 'Engraving' }) });
    await engravingWrapper.locator('input[type="text"]').fill('STUDIO 2026');

    await expect(page.getByText('₹650').first()).toBeVisible();

    await page.getByRole('button', { name: /Add to Cart/i }).click();
    await expect(page.getByRole('heading', { name: 'Your Bag (1)' })).toBeVisible();

    await page.getByRole('link', { name: 'View Cart', exact: true }).click();
    await page.waitForURL('**/cart');
    await expect(page.getByText('T3 Custom Plaque')).toBeVisible();
    await expect(page.getByText('₹650').first()).toBeVisible();
    await expect(page.getByText(/incl\. \+₹150 custom/)).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-09');
  });

  test('T3-10 (F1 + F3 + F12): Admin category & banner media uploads render on Storefront while logo stays intact', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await signInAdminUi(page);

    await page.getByRole('button', { name: 'Categories', exact: true }).click();
    await page.getByRole('button', { name: 'Edit' }).first().click();

    const catForm = page
      .locator('form')
      .filter({ has: page.getByRole('button', { name: 'Save Category' }) });
    const catUploadResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/upload') && res.status() === 201
    );
    await catForm.locator('input[type="file"]').setInputFiles(fixtures.validPng);
    await catUploadResp;
    await expect(catForm.getByPlaceholder('Image URL')).toHaveValue(/\/api\/files\?path=categories\//);

    const catSaveResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/categories/') && res.request().method() === 'PUT'
    );
    await catForm.getByRole('button', { name: 'Save Category' }).click();
    expect((await catSaveResp).status()).toBe(200);

    await page.getByRole('button', { name: 'Banners', exact: true }).click();
    const heroCard = page.locator('div.studio-card').filter({ hasText: 'Slot: hero' }).first();
    await heroCard.getByPlaceholder('Headline').fill('Crafted in 3D — T3 Hero');

    const bannerUploadResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/upload') && res.status() === 201
    );
    await heroCard.locator('input[type="file"]').setInputFiles(fixtures.validJpg);
    await bannerUploadResp;
    await expect(heroCard.getByPlaceholder('Banner Image URL')).toHaveValue(
      /\/api\/files\?path=banners\//
    );

    const bannerSaveResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/banners/') && res.request().method() === 'PUT'
    );
    await heroCard.getByRole('button', { name: 'Save Banner' }).click();
    expect((await bannerSaveResp).status()).toBe(200);

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toContainText('Crafted in 3D — T3 Hero');
    await expect(page.locator('img[src*="/api/files?path=banners/"]').first()).toBeVisible();
    await assertUntouchedLogo(page);
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    await page.goto('/categories', { waitUntil: 'networkidle' });
    await expect(page.locator('img[src*="/api/files?path=categories/"]').first()).toBeVisible();
    await assertUntouchedLogo(page);
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    guard.assertClean('T3-10');
  });

  test('T3-11 (F2 + F12): Newly published product appears in /sitemap.xml and social crawler og-renderer.php', async ({
    page,
    request,
  }) => {
    const guard = attachConsoleGuard(page);

    await signInAdminUi(page);
    await page.getByRole('button', { name: 'Products', exact: true }).click();
    await page.getByRole('button', { name: 'Add Product' }).click();

    const modal = page
      .locator('form')
      .filter({ has: page.getByRole('button', { name: 'Save Product' }) });

    await inputAfterLabel(modal, 'Product Name *').fill('Studio Test Lamp');
    await inputAfterLabel(modal, 'SKU *').fill('AAK-T3-LAMP');
    await inputAfterLabel(modal, 'Price (INR ₹) *').fill('1750');
    await inputAfterLabel(modal, 'Short Description').fill('Warm architectural studio lamp.');
    await inputAfterLabel(modal, 'Full Description *').fill(
      'Precision 3D-printed architectural studio lamp for desks and shelves.'
    );

    const imgUploadResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/upload') && res.status() === 201
    );
    await modal.locator('input[type="file"][multiple]').setInputFiles(fixtures.validJpg);
    await imgUploadResp;

    const createResp = page.waitForResponse(
      (res) => res.url().includes('/api/admin/products') && res.request().method() === 'POST'
    );
    await modal.getByRole('button', { name: 'Save Product' }).click();
    expect((await createResp).status()).toBe(201);

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('/product/studio-test-lamp');

    const ogDirectRes = await request.get('/api/seo/og-renderer.php?slug=studio-test-lamp');
    expect(ogDirectRes.status()).toBe(200);
    const ogDirectHtml = await ogDirectRes.text();
    expect(ogDirectHtml).toContain('Studio Test Lamp');
    expect(ogDirectHtml).toContain('1,750');
    expect(ogDirectHtml).toContain('<meta property="og:title"');

    const ogBotRes = await request.get('/product/studio-test-lamp', {
      headers: { 'User-Agent': 'WhatsApp/2.23.20.0' },
    });
    expect(ogBotRes.status()).toBe(200);
    const ogBotHtml = await ogBotRes.text();
    expect(ogBotHtml).toContain('Studio Test Lamp');
    expect(ogBotHtml).toContain('1,750');

    await page.goto('/product/studio-test-lamp', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toContainText('Studio Test Lamp');

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-11');
  });

  test('T3-12 (F5 + F10 + F13): Cross-user isolation blocks Customer B from Customer A order and private customization file (403)', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    let orderNumber = '';
    let storedPath = '';

    const apiA = await E2EApiClient.create();
    const apiB = await E2EApiClient.create();
    const apiAnon = await E2EApiClient.create();

    try {
      const regA = await apiA.registerCustomer({
        name: 'Customer Alpha',
        email: 'alpha.t3@example.com',
        password: 'PassA@1234',
        phone: '9811100001',
      });
      expect(regA.status()).toBe(201);

      const upRes = await apiA.uploadFile(
        '/api/uploads/customization',
        fixtures.validPng,
        'image/png'
      );
      expect(upRes.status()).toBe(201);
      const upJson = (await upRes.json()) as {
        file: {
          stored_path: string;
          original_name: string;
          mime_type: string;
          size_bytes: number;
          url: string;
        };
      };
      storedPath = upJson.file.stored_path;
      expect(storedPath).toMatch(/^customization\//);

      const cartRes = await apiA.post('/api/cart/items', {
        product_id: 10,
        quantity: 1,
        customizations: {
          litho_size: '15x15',
          stand_color: 'ivory',
        },
        uploaded_files: {
          litho_photo: upJson.file,
        },
      });
      expect(cartRes.status()).toBe(201);

      const orderRes = await apiA.post('/api/checkout/place-order', {
        customer_name: 'Customer Alpha',
        customer_email: 'alpha.t3@example.com',
        customer_phone: '9811100001',
        address_line1: '10 Alpha Street',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pin_code: '380015',
        country: 'India',
        payment_method: 'cod',
      });
      expect(orderRes.status()).toBe(201);
      orderNumber = ((await orderRes.json()) as { order: { order_number: string } }).order
        .order_number;

      const ownerOrderRes = await apiA.get(`/api/orders/${encodeURIComponent(orderNumber)}`);
      expect(ownerOrderRes.status()).toBe(200);
      const ownerFileRes = await apiA.get(`/api/files?path=${encodeURIComponent(storedPath)}`);
      expect(ownerFileRes.status()).toBe(200);

      const regB = await apiB.registerCustomer({
        name: 'Customer Beta',
        email: 'beta.t3@example.com',
        password: 'PassB@1234',
        phone: '9811100002',
      });
      expect(regB.status()).toBe(201);

      const crossOrderRes = await apiB.get(`/api/orders/${encodeURIComponent(orderNumber)}`);
      expect(crossOrderRes.status()).toBe(403);

      const crossFileRes = await apiB.get(`/api/files?path=${encodeURIComponent(storedPath)}`);
      expect(crossFileRes.status()).toBe(403);

      const anonOrderRes = await apiAnon.get(`/api/orders/${encodeURIComponent(orderNumber)}`);
      expect(anonOrderRes.status()).toBe(403);

      const anonFileRes = await apiAnon.get(`/api/files?path=${encodeURIComponent(storedPath)}`);
      expect(anonFileRes.status()).toBe(401);
    } finally {
      await apiA.dispose();
      await apiB.dispose();
      await apiAnon.dispose();
    }

    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.locator('form input[type="email"]').fill('beta.t3@example.com');
    await page.locator('form input[type="password"]').fill('PassB@1234');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('h1').first()).toContainText('Hello, Customer Beta', {
      timeout: 15_000,
    });
    await expect(page.getByRole('button', { name: 'Orders (0)' })).toBeVisible();

    const browserCrossFile = await page.request.get(
      `/api/files?path=${encodeURIComponent(storedPath)}`
    );
    expect(browserCrossFile.status()).toBe(403);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-12');
  });

  test('T3-13 (F3 + F4 + F5): Header Search quick-chip -> Shop list view -> Product detail Personalize', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/', { waitUntil: 'networkidle' });

    await page.locator('button[aria-label="Search products"]').click();
    await page.getByRole('button', { name: 'Temple', exact: true }).click();
    await page.waitForURL('**/shop?q=Temple');

    await expect(page.getByText('Sample: Miniature Architectural Heritage Temple')).toBeVisible();

    await page.locator('button[aria-label="List view"]').click();

    const templeCard = page
      .locator('div.studio-card')
      .filter({ hasText: 'Sample: Miniature Architectural Heritage Temple' })
      .first();
    await templeCard.getByRole('link', { name: /Personalize/i }).click();
    await page.waitForURL('**/product/miniature-architectural-heritage-temple');

    await expect(page.locator('h1').first()).toContainText(
      'Sample: Miniature Architectural Heritage Temple'
    );
    await expect(page.getByRole('heading', { name: 'Personalize Your Piece' })).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-13');
  });

  test('T3-14 (F8 + F9 + F12): Stock depletion to out_of_stock on purchase and restoration on Admin cancel', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    let productId = 0;
    let productSlug = '';

    const apiAdmin = await E2EApiClient.create();
    try {
      const loginRes = await apiAdmin.loginAdmin();
      expect(loginRes.status()).toBe(200);

      const createRes = await apiAdmin.post('/api/admin/products', {
        category_id: 2,
        sku: 'AAK-LIM-002',
        name: 'Limited T3 Figurine',
        short_description: 'Limited batch of 2 units.',
        description: 'Limited edition figurine used to verify stock depletion and cancellation restore.',
        price_inr: 600,
        material: 'Matte PLA+',
        manufacturing_days: '2-3 business days',
        stock_qty: 2,
        stock_status: 'in_stock',
        is_customizable: false,
        is_published: true,
        images: [
          {
            image_url: '/assets/images/prod-temple.jpg',
            alt_text: 'Limited T3 Figurine',
            is_primary: true,
          },
        ],
      });
      expect(createRes.status()).toBe(201);
      const created = (await createRes.json()) as {
        product: { id: number; slug: string };
      };
      productId = created.product.id;
      productSlug = created.product.slug;

      await page.goto(`/product/${productSlug}`, { waitUntil: 'networkidle' });
      await expect(page.getByText('In Stock — Ready to Ship')).toBeVisible();

      await page.locator('button[aria-label="Increase quantity"]').click();
      await expect(page.getByText('Total (2 items)')).toBeVisible();

      await page.getByRole('button', { name: /Add to Cart/i }).click();
      await expect(page.getByRole('heading', { name: 'Your Bag (2)' })).toBeVisible();

      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await page.waitForURL('**/checkout');

      await fillCheckoutDelivery(page, {
        name: 'Karan Joshi',
        phone: '9825055555',
        email: 'karan.stock@example.com',
        address: '12 Navrangpura',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pin: '380009',
      });

      await page.getByRole('button', { name: /Place Order/i }).click();
      await page.waitForURL('**/order-confirmation/AAK-*');
      const orderNumber = new URL(page.url()).pathname.split('/').pop()!;

      await page.goto(`/product/${productSlug}`, { waitUntil: 'networkidle' });
      const addBtn = page.getByRole('button', { name: /Out of Stock/i });
      await expect(addBtn).toBeVisible();
      await expect(addBtn).toBeDisabled();

      await signInAdminUi(page);
      await page.getByRole('button', { name: 'Orders', exact: true }).click();
      await page
        .locator('tbody tr')
        .filter({ hasText: orderNumber })
        .getByRole('button', { name: 'Inspect & Update' })
        .click();

      await inputAfterLabel(page, 'Order Status Stage').selectOption('cancelled');
      await page.getByPlaceholder('Optional update note...').fill('Customer requested cancel');
      const cancelResp = page.waitForResponse(
        (res) => res.url().includes('/api/admin/orders/') && res.request().method() === 'PUT'
      );
      await page.getByRole('button', { name: 'Save Order Update' }).click();
      expect((await cancelResp).status()).toBe(200);

      await page.goto(`/product/${productSlug}`, { waitUntil: 'networkidle' });
      await expect(page.getByText('In Stock — Ready to Ship')).toBeVisible();
      const restoredBtn = page.getByRole('button', { name: /Add to Cart/i });
      await expect(restoredBtn).toBeEnabled();

      const checkProdRes = await apiAdmin.get(`/api/admin/products/${productId}`);
      expect(checkProdRes.status()).toBe(200);
      const checkProdJson = (await checkProdRes.json()) as {
        product: { stock_qty: number; stock_status: string };
      };
      expect(checkProdJson.product.stock_qty).toBe(2);
      expect(checkProdJson.product.stock_status).toBe('in_stock');
    } finally {
      await apiAdmin.dispose();
    }

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T3-14');
  });
});
