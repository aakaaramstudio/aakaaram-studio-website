import { expect, test, type Page } from '@playwright/test';
import { E2EApiClient } from '../helpers/api';
import {
  assertNoBrokenImages,
  assertNoHorizontalOverflow,
  attachConsoleGuard,
} from '../helpers/console-guard';
import { ADMIN_EMAIL, ADMIN_PASSWORD, resetDatabase } from '../helpers/db';
import { generateSampleFiles, type SampleFixtures } from '../helpers/sample-files';

let fixtures: SampleFixtures;

test.beforeAll(() => {
  fixtures = generateSampleFiles();
});

async function assertUntouchedLogos(page: Page): Promise<void> {
  const logos = page.locator('img[src="/assets/aakaaram-logo.png"]');
  const count = await logos.count();
  expect(count).toBeGreaterThanOrEqual(1);

  let checkedVisible = false;
  for (let i = 0; i < count; i++) {
    const logo = logos.nth(i);
    if (!(await logo.isVisible())) continue;
    checkedVisible = true;
    const metrics = await logo.evaluate((el: HTMLImageElement) => {
      const rect = el.getBoundingClientRect();
      return {
        complete: el.complete,
        naturalWidth: el.naturalWidth,
        naturalHeight: el.naturalHeight,
        renderedWidth: rect.width,
        renderedHeight: rect.height,
        objectFit: window.getComputedStyle(el).objectFit,
      };
    });
    expect(metrics.complete).toBe(true);
    expect(metrics.naturalWidth).toBeGreaterThan(0);
    expect(metrics.naturalHeight).toBeGreaterThan(0);
    expect(metrics.renderedWidth).toBeGreaterThan(0);
    expect(metrics.renderedHeight).toBeGreaterThan(0);
    expect(metrics.objectFit).toBe('contain');
    const naturalRatio = metrics.naturalWidth / metrics.naturalHeight;
    const renderedRatio = metrics.renderedWidth / metrics.renderedHeight;
    expect(Math.abs(renderedRatio - naturalRatio)).toBeLessThan(0.05);
  }
  expect(checkedVisible).toBe(true);
}

async function adminLoginUI(page: Page): Promise<void> {
  await page.goto('/admin', { waitUntil: 'networkidle' });
  await expect(page.locator('h1').first()).toContainText('Administrator Sign In');
  await page.getByPlaceholder('admin@aakaaramstudio.in').fill(ADMIN_EMAIL);
  await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Enter Admin Dashboard' }).click();
  await expect(page.locator('h1').first()).toContainText('Overview', { timeout: 15_000 });
}

async function fillCheckoutDelivery(
  page: Page,
  details: {
    name: string;
    phone: string;
    email: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pin: string;
    notes?: string;
  }
): Promise<void> {
  await page.locator('div:has(> label:text-is("Customer Name *")) input').fill(details.name);
  await page.getByPlaceholder('+91 98765 43210').fill(details.phone);
  await page.locator('div:has(> label:text-is("Email Address *")) input[type="email"]').fill(details.email);
  await page.getByPlaceholder('House / Flat No., Building, Street').fill(details.line1);
  if (details.line2) {
    await page.locator('div:has(> label:has-text("Landmark")) input').fill(details.line2);
  }
  await page.locator('div:has(> label:text-is("City *")) input').fill(details.city);
  await page.locator('div:has(> label:text-is("State *")) input').fill(details.state);
  await page.getByPlaceholder('380015').fill(details.pin);
  if (details.notes) {
    await page.getByPlaceholder('Gift message, delivery timing preference...').fill(details.notes);
  }
}

test.describe('Tier 4 — Desktop Scenarios (1280x800)', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop-only scenario');
    resetDatabase();
  });

  test('T4-01: Full Personalized Gift Purchase Journey (Home -> Category -> Customize w/ Upload -> Cart/Coupon -> COD -> Track -> Invoice)', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    // 1. Storefront discovery & brand integrity
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Shop by Category' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Best Sellers' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'New Arrivals' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Why Aakaaram Studio?' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'How It Works' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /On Instagram/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Join the Studio Dispatch' })).toBeVisible();

    await assertUntouchedLogos(page);
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    // 2. Navigate via Header Categories dropdown to Personalized Gifts
    const categoriesBtn = page.getByRole('button', { name: /Categories/i });
    await categoriesBtn.click();
    await page.locator('header a[href="/categories/personalized-gifts"]').click();
    await expect(page.locator('h1').first()).toContainText('Personalized Gifts');
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    // 3. Open Lithophane Frame & customize with file upload
    await page
      .locator('a[href="/product/illuminated-custom-photo-lithophane-frame"]')
      .first()
      .click();
    await expect(page.locator('h1').first()).toContainText(
      'Sample: Illuminated Custom Photo Lithophane Frame'
    );

    const photoField = page
      .locator('div.space-y-2')
      .filter({ has: page.locator('label.studio-label', { hasText: 'Upload Your Photograph' }) });
    await photoField.locator('input[type="file"]').setInputFiles(fixtures.validPng);
    await expect(photoField.getByText('valid-sample.png')).toBeVisible({ timeout: 10_000 });
    await expect(photoField.getByText('Replace File')).toBeVisible();

    await page.getByRole('button', { name: /20 × 20 cm Gallery/i }).click();
    await page.getByRole('button', { name: /Warm Ivory/i }).click();
    await page.getByPlaceholder('e.g. Forever & Always').fill('Happy Anniversary');

    // 949 base + 450 (20x20) + 50 (dedication) = 1449
    await expect(page.getByText('₹1,449').first()).toBeVisible();
    await page.getByRole('button', { name: 'Add to Cart' }).click();

    await expect(page.getByRole('heading', { name: /Your Bag \(1\)/i })).toBeVisible();
    // Close CartDrawer to add second personalized item so total crosses AAKAARAM150 min (1499)
    await page
      .locator('div.fixed.inset-0')
      .filter({ hasText: 'Your Bag' })
      .locator('button:has(svg.lucide-x)')
      .first()
      .click();

    // 4. Add Personalized Dual-Tone Name Keychain
    await page.goto('/product/personalized-dual-tone-name-keychain', { waitUntil: 'networkidle' });
    await page.getByPlaceholder('e.g. AARAV').fill('AARAV');
    await page.getByRole('button', { name: /Gold Silk Edition/i }).click();
    const fontField = page
      .locator('div.space-y-2')
      .filter({ has: page.locator('label.studio-label', { hasText: 'Font Style' }) });
    await fontField.locator('select').selectOption('script');
    // 199 base + 40 (Gold Silk) + 50 (Script) = 289
    await expect(page.getByText('₹289').first()).toBeVisible();
    await page.getByRole('button', { name: 'Add to Cart' }).click();

    await expect(page.getByRole('heading', { name: /Your Bag \(2\)/i })).toBeVisible();
    await page.getByRole('link', { name: 'View Cart' }).click();

    // 5. Cart review + AAKAARAM150 coupon
    await expect(page.locator('h1').first()).toContainText('Shopping Bag');
    await expect(page.getByText('valid-sample.png')).toBeVisible();
    await expect(page.getByText('Happy Anniversary')).toBeVisible();
    await expect(page.getByText('AARAV')).toBeVisible();

    await page.getByPlaceholder('e.g. WELCOME10').fill('AAKAARAM150');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByText(/AAKAARAM150 applied/i)).toBeVisible();
    // 1449 + 289 = 1738 - 150 = 1588 (FREE shipping >= 999)
    await expect(page.getByText('₹1,588').first()).toBeVisible();
    await expect(page.getByText('FREE')).toBeVisible();

    await page.getByRole('link', { name: /Proceed to Checkout/i }).click();

    // 6. Checkout with COD (default)
    await expect(page.locator('h1').first()).toContainText('Checkout');
    await fillCheckoutDelivery(page, {
      name: 'Ananya Desai',
      phone: '9876543210',
      email: 'ananya.t401@example.com',
      line1: '42 Heritage Lane, Satellite',
      city: 'Ahmedabad',
      state: 'Gujarat',
      pin: '380015',
      notes: 'Pack as anniversary gift',
    });

    const codRadio = page
      .locator('label')
      .filter({ hasText: 'Cash on Delivery (COD)' })
      .locator('input[type="radio"]');
    await expect(codRadio).toBeChecked();

    const rzpRadio = page
      .locator('label')
      .filter({ hasText: /Razorpay Online Payment/i })
      .locator('input[type="radio"]');
    await expect(rzpRadio).toBeDisabled();
    await expect(page.getByText('Coming Soon')).toBeVisible();

    await page.getByRole('button', { name: /Place Order/i }).click();

    // 7. Order Confirmation + Print Invoice + OrderTimeline
    await page.waitForURL(/\/order-confirmation\/AAK-/);
    const match = page.url().match(/\/order-confirmation\/(AAK-[A-Z0-9-]+)/i);
    expect(match).not.toBeNull();
    const orderNumber = match![1];

    await expect(page.locator('h1').first()).toContainText('Thank You, Ananya Desai!');
    await expect(page.getByText(orderNumber).first()).toBeVisible();
    await expect(page.getByText('Order Placed').first()).toBeVisible();
    await expect(page.getByText('Production & Dispatch Log')).toBeVisible();

    // Stub window.print to verify Print Invoice invokes print dialog cleanly
    await page.evaluate(() => {
      (window as unknown as { __e2ePrinted?: boolean }).__e2ePrinted = false;
      window.print = () => {
        (window as unknown as { __e2ePrinted?: boolean }).__e2ePrinted = true;
      };
    });
    await page.getByRole('button', { name: 'Print Invoice' }).click();
    const printed = await page.evaluate(
      () => (window as unknown as { __e2ePrinted?: boolean }).__e2ePrinted
    );
    expect(printed).toBe(true);

    // 8. Track Order verification
    await page.getByRole('link', { name: 'Track Order Status' }).click();
    await expect(page.locator('h1').first()).toContainText('Track Your Order');
    await page.getByPlaceholder('Order ID (e.g. AAK-20261129-ABCD)').fill(orderNumber);
    await page.getByPlaceholder('Email or Mobile Number').fill('9876543210');
    await page.getByRole('button', { name: 'Track' }).click();

    await expect(page.getByText(`Order #${orderNumber}`)).toBeVisible();
    await expect(page.getByText(/order placed/i).first()).toBeVisible();
    await expect(page.getByText('₹1,588')).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T4-01 Personalized Gift Journey');
  });

  test('T4-03: Bespoke Custom 3D Printing Quotation Lifecycle (Upload Validation + .stl -> Admin Download & Quote -> Customer Portal)', async ({
    page,
    browser,
  }) => {
    const guard = attachConsoleGuard(page);

    // 1. Verify invalid file upload rejection (.php & XSS .svg) via API so browser console stays clean
    const api = await E2EApiClient.create();
    try {
      const phpRes = await api.uploadFile(
        '/api/uploads/inquiry',
        fixtures.invalidPhp,
        'application/x-php'
      );
      expect(phpRes.status()).toBe(422);

      const xssRes = await api.uploadFile(
        '/api/uploads/inquiry',
        fixtures.invalidXssSvg,
        'image/svg+xml'
      );
      expect(xssRes.status()).toBe(422);
    } finally {
      await api.dispose();
    }

    // 2. Register customer so Custom Quotes portal tracks inquiry cleanly
    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Register', exact: true }).click();
    await page.locator('div:has(> label:text-is("Full Name *")) input').fill('Rohan Kulkarni');
    await page.getByPlaceholder('+91 98765 43210').fill('9825011223');
    await page.locator('input[type="email"]').fill('rohan.t403@example.com');
    await page.locator('input[type="password"]').fill('CustomerPass@2026');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('h1').first()).toContainText('Hello, Rohan Kulkarni');

    // 3. Navigate via Header Customization dropdown -> Upload Your Design
    await page.getByRole('button', { name: /Customization/i }).click();
    await page.locator('header a[href="/custom-request"]').click();
    await expect(page.locator('h1').first()).toContainText("Imagine It. We'll Print It.");

    await page
      .getByPlaceholder(
        'Tell us what you want to create, how it will be used, and any critical details...'
      )
      .fill('Precision planetary gear housing with 0.12mm tolerance');

    await page
      .locator('input[type="file"][multiple]')
      .setInputFiles([fixtures.validStl, fixtures.validJpg]);
    await expect(page.getByText('valid-cube.stl')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('valid-sample.jpg')).toBeVisible({ timeout: 10_000 });

    await page.getByPlaceholder('e.g. 15 × 10 × 12 cm').fill('12 × 12 × 8 cm');
    await page.locator('form select').selectOption('PETG');
    await page.getByPlaceholder('e.g. Matte Ivory / Bronze').fill('Matte Charcoal');
    await page.locator('div:has(> label:text-is("Quantity")) input[type="number"]').fill('2');
    await page.getByPlaceholder('e.g. ₹1,500 – ₹3,000').fill('₹1,500 – ₹2,500');
    await page
      .getByPlaceholder('Deadline, finish, gift box, mounting holes...')
      .fill('Smooth finish on outer flange');

    await page.getByRole('button', { name: 'Request Custom Quotation' }).click();

    const inquiryHeading = page.locator('h2', { hasText: /Inquiry ID:\s*INQ-/i });
    await expect(inquiryHeading).toBeVisible({ timeout: 10_000 });
    const headingText = (await inquiryHeading.textContent()) || '';
    const inqMatch = headingText.match(/(INQ-[A-Z0-9-]+)/i);
    expect(inqMatch).not.toBeNull();
    const inquiryNumber = inqMatch![1];

    const waLink = page.getByRole('link', { name: /Discuss on WhatsApp/i });
    await expect(waLink).toHaveAttribute('href', new RegExp(inquiryNumber));

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    // 4. Admin inspects inquiry, downloads .stl file, and issues quote in isolated context
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminContext.newPage();
    const adminGuard = attachConsoleGuard(adminPage);

    try {
      await adminLoginUI(adminPage);
      await adminPage.getByRole('button', { name: 'Custom Quotes' }).click();
      await expect(adminPage.locator('h1').first()).toContainText('Custom Quotes');

      const inqCard = adminPage.locator('.studio-card').filter({ hasText: inquiryNumber });
      await expect(inqCard).toBeVisible();

      const stlLink = inqCard.locator('a', { hasText: 'valid-cube.stl' });
      await expect(stlLink).toBeVisible();
      const stlHref = await stlLink.getAttribute('href');
      expect(stlHref).toContain('/api/files?path=inquiries/');

      const stlDownloadRes = await adminPage.request.get(stlHref!);
      expect(stlDownloadRes.status()).toBe(200);
      expect(stlDownloadRes.headers()['content-disposition'] || '').toContain('attachment');
      const stlText = await stlDownloadRes.text();
      expect(stlText).toContain('solid aakaaram_e2e');

      await inqCard.locator('select').selectOption('quoted');
      await inqCard.locator('input[type="number"]').fill('1850');
      await inqCard
        .getByPlaceholder('Lead time, print notes...')
        .fill('PETG 0.12mm layer height, 4-day dispatch');
      await inqCard.getByRole('button', { name: 'Save Quote' }).click();
      await expect(adminPage.getByText('Inquiry quotation & status updated.')).toBeVisible();

      await assertNoBrokenImages(adminPage);
      await assertNoHorizontalOverflow(adminPage);
      adminGuard.assertClean('T4-03 Admin Custom Quotes');
    } finally {
      await adminContext.close();
    }

    // 5. Customer portal verifies quote & studio note
    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^Custom Quotes/i }).click();
    const customerInqCard = page.locator('.studio-card').filter({ hasText: inquiryNumber });
    await expect(customerInqCard).toBeVisible();
    await expect(customerInqCard.getByText('quoted')).toBeVisible();
    await expect(customerInqCard.getByText('Quote: ₹1,850')).toBeVisible();
    await expect(
      customerInqCard.getByText(/PETG 0\.12mm layer height, 4-day dispatch/)
    ).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T4-03 Customer Custom Quote Lifecycle');
  });

  test('T4-04: Complete Admin CMS Operations & 9-Stage Fulfillment Sync', async ({
    page,
    browser,
  }) => {
    const adminGuard = attachConsoleGuard(page);

    // 1. Admin logs in, inspects KPIs, creates customizable Best Seller product
    await adminLoginUI(page);
    await expect(page.getByText('Total Sales')).toBeVisible();
    await expect(page.getByText('Total Orders')).toBeVisible();
    await expect(page.getByText('Total Products')).toBeVisible();
    await expect(page.getByText('Custom Inquiries')).toBeVisible();

    await page.getByRole('button', { name: 'Products' }).click();
    await page.getByRole('button', { name: 'Add Product' }).click();

    const modalForm = page.locator('form').filter({ hasText: 'Add New Product' });
    await expect(modalForm).toBeVisible();

    await modalForm
      .locator('div:has(> label:text-is("Product Name *")) input')
      .fill('Artisan Horizon Litho Lamp');
    await modalForm.locator('div:has(> label:text-is("SKU *")) input').fill('AAK-E2E-T404');
    await modalForm
      .locator('div:has(> label:text-is("Category *")) select')
      .selectOption({ label: 'Lamps & Lighting' });
    await modalForm.locator('div:has(> label:text-is("Price (INR ₹) *")) input').fill('1600');
    await modalForm
      .locator('div:has(> label:text-is("Full Description *")) textarea')
      .fill('Bespoke parametric lithophane ambient lamp created during E2E CMS test.');
    await modalForm
      .locator('div:has(> label:text-is("Availability Status")) select')
      .selectOption('in_stock');
    await modalForm.locator('div:has(> label:text-is("Stock Quantity")) input').fill('5');

    // Upload primary product photo
    await modalForm.locator('input[type="file"][multiple]').setInputFiles(fixtures.validJpg);
    await expect(modalForm.locator('img').first()).toBeVisible({ timeout: 10_000 });

    // Check Published, Best Seller, Enable Product Customization
    await modalForm.getByLabel('Published').check();
    await modalForm.getByLabel('Best Seller').check();
    await modalForm.getByLabel(/Enable Product Customization/i).check();

    // Add 3 customization fields: color, radio, text
    const addFieldBtn = modalForm.getByRole('button', { name: /Add Field/i });
    await addFieldBtn.click();
    await addFieldBtn.click();
    await addFieldBtn.click();

    const fieldCards = modalForm.locator('div.rounded-xl.bg-offwhite');
    // Field 0: Color Swatches
    const f0 = fieldCards.nth(0);
    await f0.getByPlaceholder('Field Label (e.g. Custom Name)').fill('Finish Palette');
    await f0.locator('select').selectOption('color');
    await f0.getByLabel('Req').check();
    await f0.getByRole('button', { name: '+ Add Option' }).click();
    await f0.getByRole('button', { name: '+ Add Option' }).click();
    const f0Opt0 = f0.locator('div.grid.grid-cols-12').nth(0);
    await f0Opt0.getByPlaceholder('Label').fill('Ivory Matte');
    await f0Opt0.getByPlaceholder('key').fill('ivory-matte');
    await f0Opt0.getByPlaceholder('#Hex').fill('#FAF7F2');
    await f0Opt0.getByPlaceholder('+₹').fill('0');
    const f0Opt1 = f0.locator('div.grid.grid-cols-12').nth(1);
    await f0Opt1.getByPlaceholder('Label').fill('Bronze Silk');
    await f0Opt1.getByPlaceholder('key').fill('bronze-silk');
    await f0Opt1.getByPlaceholder('#Hex').fill('#8B6A4A');
    await f0Opt1.getByPlaceholder('+₹').fill('150');

    // Field 1: Radio Buttons
    const f1 = fieldCards.nth(1);
    await f1.getByPlaceholder('Field Label (e.g. Custom Name)').fill('Lamp Size');
    await f1.locator('select').selectOption('radio');
    await f1.getByLabel('Req').check();
    await f1.getByRole('button', { name: '+ Add Option' }).click();
    await f1.getByRole('button', { name: '+ Add Option' }).click();
    const f1Opt0 = f1.locator('div.grid.grid-cols-12').nth(0);
    await f1Opt0.getByPlaceholder('Label').fill('Standard 18cm');
    await f1Opt0.getByPlaceholder('key').fill('std-18');
    await f1Opt0.getByPlaceholder('+₹').fill('0');
    const f1Opt1 = f1.locator('div.grid.grid-cols-12').nth(1);
    await f1Opt1.getByPlaceholder('Label').fill('Grand 26cm');
    await f1Opt1.getByPlaceholder('key').fill('grand-26');
    await f1Opt1.getByPlaceholder('+₹').fill('350');

    // Field 2: Text Input (+100)
    const f2 = fieldCards.nth(2);
    await f2.getByPlaceholder('Field Label (e.g. Custom Name)').fill('Base Engraving');
    await f2.locator('select').selectOption('text');
    await f2.getByPlaceholder('+INR').fill('100');

    await modalForm.getByRole('button', { name: 'Save Product' }).click();
    await expect(modalForm).toBeHidden({ timeout: 10_000 });
    await expect(page.getByText('Artisan Horizon Litho Lamp').first()).toBeVisible();

    // 2. Customer context discovers new Best Seller on Home & orders it
    const custContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const custPage = await custContext.newPage();
    const custGuard = attachConsoleGuard(custPage);
    let orderNumber = '';

    try {
      await custPage.goto('/', { waitUntil: 'networkidle' });
      await expect(custPage.getByText('Artisan Horizon Litho Lamp').first()).toBeVisible();

      await custPage.goto('/product/artisan-horizon-litho-lamp', { waitUntil: 'networkidle' });
      await custPage.getByRole('button', { name: /Bronze Silk/i }).click();
      await custPage.getByRole('button', { name: /Grand 26cm/i }).click();
      const engraveField = custPage
        .locator('div.space-y-2')
        .filter({ has: custPage.locator('label.studio-label', { hasText: 'Base Engraving' }) });
      await engraveField.locator('input[type="text"]').fill('STUDIO E2E');

      // 1600 + 150 + 350 + 100 = 2200
      await expect(custPage.getByText('₹2,200').first()).toBeVisible();
      await custPage.getByRole('button', { name: 'Add to Cart' }).click();
      await custPage.getByRole('link', { name: 'Checkout' }).click();

      await fillCheckoutDelivery(custPage, {
        name: 'Meera Joshi',
        phone: '9898123456',
        email: 'meera.t404@example.com',
        line1: '10 CG Road, Navrangpura',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pin: '380009',
      });
      await custPage.getByRole('button', { name: /Place Order/i }).click();
      await custPage.waitForURL(/\/order-confirmation\/AAK-/);
      orderNumber = custPage.url().match(/\/order-confirmation\/(AAK-[A-Z0-9-]+)/i)![1];
      await assertNoBrokenImages(custPage);
      await assertNoHorizontalOverflow(custPage);

      // 3. Admin transitions order through all 9 fulfillment stages
      await page.getByRole('button', { name: 'Orders' }).click();
      await page
        .getByPlaceholder('Search order ID, name, email, or mobile...')
        .fill(orderNumber);
      const orderRow = page.locator('tbody tr').filter({ hasText: orderNumber });
      await expect(orderRow).toBeVisible();
      await orderRow.getByRole('button', { name: 'Inspect & Update' }).click();

      const orderModal = page
        .locator('div.fixed.inset-0')
        .filter({ hasText: `Order #${orderNumber}` });
      await expect(orderModal).toBeVisible();

      const stageUpdates: Array<{
        status: string;
        paymentStatus?: string;
        courier?: string;
        tracking?: string;
        eta?: string;
        note: string;
      }> = [
        { status: 'payment_confirmed', paymentStatus: 'paid', note: 'COD verified on call' },
        { status: 'processing', note: 'Queued for STL slicing' },
        { status: 'printing_in_progress', note: 'Printing on Bambu X1C' },
        { status: 'quality_check', note: 'Tolerance & LED check passed' },
        { status: 'packed', note: 'Double-cushioned keepsake box' },
        {
          status: 'shipped',
          courier: 'BlueDart',
          tracking: 'BD4049988',
          eta: '5 Dec 2026',
          note: 'Dispatched from Ahmedabad hub',
        },
        { status: 'out_for_delivery', note: 'With local delivery partner' },
        { status: 'delivered', note: 'Delivered and signed by Meera' },
      ];

      for (const step of stageUpdates) {
        const statusSelect = orderModal
          .locator('div:has(> label:text-is("Order Status Stage")) select');
        await statusSelect.selectOption(step.status);
        if (step.paymentStatus) {
          await orderModal
            .locator('div:has(> label:text-is("Payment Status")) select')
            .selectOption(step.paymentStatus);
        }
        if (step.courier) {
          await orderModal.getByPlaceholder('Delhivery / BlueDart').fill(step.courier);
        }
        if (step.tracking) {
          await orderModal
            .locator('div:has(> label:text-is("Tracking Number")) input')
            .fill(step.tracking);
        }
        if (step.eta) {
          await orderModal.getByPlaceholder('e.g. 5 Dec 2026').fill(step.eta);
        }
        await orderModal.getByPlaceholder('Optional update note...').fill(step.note);
        await Promise.all([
          page.waitForResponse(
            (res) =>
              res.url().includes('/api/admin/orders/') &&
              res.request().method() === 'PUT' &&
              res.status() === 200
          ),
          orderModal.getByRole('button', { name: 'Save Order Update' }).click(),
        ]);
        await expect(page.getByText('Order updated.').first()).toBeVisible();
      }

      // 4. Customer verifies all 9 stages + logs on /track-order
      await custPage.goto('/track-order', { waitUntil: 'networkidle' });
      await custPage.getByPlaceholder('Order ID (e.g. AAK-20261129-ABCD)').fill(orderNumber);
      await custPage.getByPlaceholder('Email or Mobile Number').fill('meera.t404@example.com');
      await custPage.getByRole('button', { name: 'Track' }).click();

      await expect(custPage.getByText(`Order #${orderNumber}`)).toBeVisible();
      await expect(custPage.getByText('BlueDart • Tracking: BD4049988')).toBeVisible();
      const stageLabels = [
        'Order Placed',
        'Payment Confirmed',
        'Processing',
        'Printing in Progress',
        'Quality Check',
        'Packed',
        'Shipped',
        'Out for Delivery',
        'Delivered',
      ];
      for (const label of stageLabels) {
        await expect(custPage.getByText(label).first()).toBeVisible();
      }
      await expect(custPage.getByText('Dispatched from Ahmedabad hub')).toBeVisible();
      await expect(custPage.getByText('Delivered and signed by Meera')).toBeVisible();

      await assertNoBrokenImages(custPage);
      await assertNoHorizontalOverflow(custPage);
      custGuard.assertClean('T4-04 Customer Track 9 Stages');
    } finally {
      await custContext.close();
    }

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    adminGuard.assertClean('T4-04 Admin CMS & Fulfillment');
  });

  test('T4-05: Future-Ready Payments R3 Configuration & Manual UPI / Razorpay Toggle Flow', async ({
    page,
    browser,
  }) => {
    const custGuard = attachConsoleGuard(page);

    // 1. Add standard product to cart & verify R3 checkout defaults
    await page.goto('/product/helix-architectural-sculptural-vase', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await page.getByRole('link', { name: 'Checkout' }).click();

    await expect(page.locator('h1').first()).toContainText('Checkout');
    const codRadio = page
      .locator('label')
      .filter({ hasText: 'Cash on Delivery (COD)' })
      .locator('input[type="radio"]');
    const orderReqRadio = page
      .locator('label')
      .filter({ hasText: 'Direct Studio Order Confirmation' })
      .locator('input[type="radio"]');
    const upiRadio = page
      .locator('label')
      .filter({ hasText: 'Direct UPI Transfer' })
      .locator('input[type="radio"]');
    const rzpRadio = page
      .locator('label')
      .filter({ hasText: /Razorpay Online Payment/i })
      .locator('input[type="radio"]');

    await expect(codRadio).toBeVisible();
    await expect(codRadio).toBeChecked();
    await expect(orderReqRadio).toBeVisible();
    await expect(upiRadio).toHaveCount(0);
    await expect(rzpRadio).toBeDisabled();
    await expect(page.getByText('Coming Soon')).toBeVisible();

    // 2. Admin toggles Manual UPI & Razorpay ON in Settings
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminContext.newPage();
    const adminGuard = attachConsoleGuard(adminPage);

    try {
      await adminLoginUI(adminPage);
      await adminPage.getByRole('button', { name: 'Settings' }).click();
      await expect(adminPage.getByText('Payment Settings')).toBeVisible();

      await adminPage.getByLabel('Enable Manual UPI Transfer').check();
      await adminPage
        .getByPlaceholder('Manual UPI ID (e.g. aakaaram@okaxis)')
        .fill('studio@okaxis');
      await adminPage.getByLabel(/Enable Razorpay Gateway/i).check();
      await adminPage.getByRole('button', { name: 'Save All Studio Settings' }).click();
      await expect(adminPage.getByText('Studio settings saved.')).toBeVisible();

      // 3. Customer reloads Checkout -> sees Manual UPI & Razorpay enabled, places Manual UPI order
      await page.reload({ waitUntil: 'networkidle' });
      await expect(upiRadio).toBeVisible();
      await expect(page.getByText('studio@okaxis')).toBeVisible();
      await expect(rzpRadio).toBeEnabled();
      await expect(page.getByText('Coming Soon')).toHaveCount(0);

      await upiRadio.check();
      await page
        .getByPlaceholder('Enter 12-digit UPI UTR / Reference Number')
        .fill('412345678901');
      await fillCheckoutDelivery(page, {
        name: 'Karan Patel',
        phone: '9712345678',
        email: 'karan.t405@example.com',
        line1: '77 Sindhu Bhavan Road',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pin: '380054',
      });
      await page.getByRole('button', { name: /Place Order/i }).click();

      await page.waitForURL(/\/order-confirmation\/AAK-/);
      const orderNumber = page.url().match(/\/order-confirmation\/(AAK-[A-Z0-9-]+)/i)![1];
      await expect(page.getByText(/manual upi/i)).toBeVisible();

      // 4. Admin verifies awaiting verification + UPI UTR on Orders tab
      await adminPage.getByRole('button', { name: 'Orders' }).click();
      const row = adminPage.locator('tbody tr').filter({ hasText: orderNumber });
      await expect(row).toBeVisible();
      await expect(row.getByText(/awaiting verification/i)).toBeVisible();
      await row.getByRole('button', { name: 'Inspect & Update' }).click();
      await expect(adminPage.getByText('UPI UTR: 412345678901')).toBeVisible();
      await adminPage.locator('div.fixed.inset-0 button:has(svg.lucide-x)').first().click();

      // 5. Admin restores default R3 payment settings (COD & Order Request active; Manual UPI & Razorpay off)
      await adminPage.getByRole('button', { name: 'Settings' }).click();
      await adminPage.getByLabel('Enable Cash on Delivery (COD)').check();
      await adminPage.getByLabel('Enable Direct Studio Order Confirmation').check();
      await adminPage.getByLabel('Enable Manual UPI Transfer').uncheck();
      await adminPage.getByLabel(/Enable Razorpay Gateway/i).uncheck();
      await adminPage.getByRole('button', { name: 'Save All Studio Settings' }).click();
      await expect(adminPage.getByText('Studio settings saved.')).toBeVisible();

      await assertNoBrokenImages(adminPage);
      await assertNoHorizontalOverflow(adminPage);
      adminGuard.assertClean('T4-05 Admin R3 Settings');
    } finally {
      await adminContext.close();
    }

    // 6. Verify defaults restored for subsequent shoppers
    await page.goto('/product/helix-architectural-sculptural-vase', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await page.getByRole('link', { name: 'Checkout' }).click();
    await expect(codRadio).toBeChecked();
    await expect(upiRadio).toHaveCount(0);
    await expect(rzpRadio).toBeDisabled();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    custGuard.assertClean('T4-05 Checkout R3 Flow');
  });

  test('T4-07: Multi-Actor Security, SEO & Private Asset Audit (/robots.txt, /sitemap.xml, JSON-LD, RBAC, Private Files, CSRF)', async ({
    page,
    request,
  }) => {
    const guard = attachConsoleGuard(page);

    // 1. Crawler & SEO verification
    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt).toContain('Disallow: /admin');
    expect(robotsTxt).toContain('Sitemap:');

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    expect((sitemapRes.headers()['content-type'] || '').toLowerCase()).toContain('xml');
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('<urlset');
    expect(sitemapXml).toContain('/shop');
    expect(sitemapXml).toContain('/custom-request');
    expect(sitemapXml).toContain('/categories/');
    expect(sitemapXml).toContain('/product/faceted-matte-bronze-ganesha-idol');

    // Social crawler OG renderer
    const ogRes = await request.get('/product/faceted-matte-bronze-ganesha-idol', {
      headers: { 'User-Agent': 'WhatsApp/2.23.20.0' },
    });
    expect(ogRes.status()).toBe(200);
    const ogHtml = await ogRes.text();
    expect(ogHtml).toContain('og:title');
    expect(ogHtml).toContain('og:image');
    expect(ogHtml).toContain('Sample: Faceted Matte Bronze Ganesha Idol');

    // JSON-LD on Home & Product Detail
    await page.goto('/', { waitUntil: 'networkidle' });
    const homeJsonLd = await page.locator('#aakaaram-jsonld').textContent();
    expect(homeJsonLd).toBeTruthy();
    const homeOrg = JSON.parse(homeJsonLd!) as Record<string, unknown>;
    expect(homeOrg['@type']).toBe('Organization');
    expect(homeOrg['name']).toBe('Aakaaram Studio');
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    await page.goto('/product/faceted-matte-bronze-ganesha-idol', { waitUntil: 'networkidle' });
    const prodJsonLd = await page.locator('#aakaaram-jsonld').textContent();
    expect(prodJsonLd).toBeTruthy();
    const prodSchemaList = JSON.parse(prodJsonLd!) as Array<Record<string, unknown>>;
    expect(Array.isArray(prodSchemaList)).toBe(true);
    expect(prodSchemaList.some((s) => s['@type'] === 'Organization')).toBe(true);
    const productLd = prodSchemaList.find((s) => s['@type'] === 'Product');
    expect(productLd).toBeDefined();
    expect(productLd!['name']).toBe('Sample: Faceted Matte Bronze Ganesha Idol');
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    // 2. Multi-actor API security audit (Private Files, RBAC, CSRF)
    const custA = await E2EApiClient.create();
    const custB = await E2EApiClient.create();
    const anon = await E2EApiClient.create();
    const adminApi = await E2EApiClient.create();

    try {
      const regA = await custA.registerCustomer({
        name: 'Actor A',
        email: 'actor.a.t407@example.com',
        password: 'Password@2026',
        phone: '9800000001',
      });
      expect(regA.status()).toBe(201);

      // Customer A uploads private customization image + inquiry STL
      const upCustRes = await custA.uploadFile(
        '/api/uploads/customization',
        fixtures.validPng,
        'image/png'
      );
      expect(upCustRes.status()).toBe(200);
      const upCustJson = (await upCustRes.json()) as {
        file: { stored_path: string; original_name: string; mime_type: string; size_bytes: number };
      };
      const custPath = upCustJson.file.stored_path;
      expect(custPath).toMatch(/^customization\/\d{4}-\d{2}\//);

      // Attach to Customer A's cart so ownership link exists in DB
      const cartAddRes = await custA.post('/api/cart/items', {
        product_id: 10,
        quantity: 1,
        customizations: { litho_size: '15x15', stand_color: 'warm-ivory' },
        uploaded_files: { litho_photo: upCustJson.file },
      });
      expect(cartAddRes.status()).toBe(200);

      const upInqRes = await custA.uploadFile(
        '/api/uploads/inquiry',
        fixtures.validStl,
        'application/octet-stream'
      );
      expect(upInqRes.status()).toBe(200);
      const upInqJson = (await upInqRes.json()) as {
        file: { stored_path: string; original_name: string; mime_type: string; size_bytes: number };
      };
      const inqPath = upInqJson.file.stored_path;
      expect(inqPath).toMatch(/^inquiries\/\d{4}-\d{2}\//);

      const inqSubmit = await custA.post('/api/inquiries', {
        name: 'Actor A',
        phone: '9800000001',
        email: 'actor.a.t407@example.com',
        description: 'Private STL ownership audit',
        material: 'PLA+',
        quantity: 1,
        files: [upInqJson.file],
      });
      expect(inqSubmit.status()).toBe(201);

      // Customer B registers
      const regB = await custB.registerCustomer({
        name: 'Actor B',
        email: 'actor.b.t407@example.com',
        password: 'Password@2026',
        phone: '9800000002',
      });
      expect(regB.status()).toBe(201);

      // Private file auth: unauthenticated -> 401/403; wrong user (B) -> 403; path traversal -> 404/403
      const anonCustRes = await anon.get(`/api/files?path=${encodeURIComponent(custPath)}`);
      expect([401, 403]).toContain(anonCustRes.status());
      const anonInqRes = await anon.get(`/api/files?path=${encodeURIComponent(inqPath)}`);
      expect([401, 403]).toContain(anonInqRes.status());

      const bCustRes = await custB.get(`/api/files?path=${encodeURIComponent(custPath)}`);
      expect(bCustRes.status()).toBe(403);
      const bInqRes = await custB.get(`/api/files?path=${encodeURIComponent(inqPath)}`);
      expect(bInqRes.status()).toBe(403);

      const travRes = await anon.get('/api/files?path=../secrets.e2e.php');
      expect([403, 404]).toContain(travRes.status());

      // Owner A and Admin can read private files -> 200
      const aCustRes = await custA.get(`/api/files?path=${encodeURIComponent(custPath)}`);
      expect(aCustRes.status()).toBe(200);
      const aInqRes = await custA.get(`/api/files?path=${encodeURIComponent(inqPath)}`);
      expect(aInqRes.status()).toBe(200);

      const adminLoginRes = await adminApi.loginAdmin();
      expect(adminLoginRes.status()).toBe(200);
      expect((await adminApi.get(`/api/files?path=${encodeURIComponent(custPath)}`)).status()).toBe(200);
      expect((await adminApi.get(`/api/files?path=${encodeURIComponent(inqPath)}`)).status()).toBe(200);

      // RBAC: non-admin blocked from /api/admin/* -> 403
      expect((await custB.get('/api/admin/overview')).status()).toBe(403);
      expect((await custB.get('/api/admin/orders')).status()).toBe(403);
      expect((await custB.put('/api/admin/settings', {})).status()).toBe(403);

      // CSRF rejection: mutating POST without X-CSRF-Token -> 419
      const csrfFailRes = await custA.context.post('/api/cart/items', {
        data: { product_id: 4, quantity: 1 },
      });
      expect(csrfFailRes.status()).toBe(419);
    } finally {
      await custA.dispose();
      await custB.dispose();
      await anon.dispose();
      await adminApi.dispose();
    }

    // 3. Browser UI check: Customer B logged in visiting /admin sees Administrator Sign In gate with 0 errors
    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.locator('input[type="email"]').fill('actor.b.t407@example.com');
    await page.locator('input[type="password"]').fill('Password@2026');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('h1').first()).toContainText('Hello, Actor B');

    await page.goto('/admin', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toContainText('Administrator Sign In');
    await expect(page.getByText('Total Sales')).toHaveCount(0);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T4-07 Multi-Actor Security & SEO Audit');
  });
});

test.describe('Tier 4 — Mobile Scenarios (390x844)', () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium', 'Mobile-only scenario');
    resetDatabase();
  });

  test('T4-02: Mobile Storefront Discovery, Search, Filter, Gallery & Order Request Checkout', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    // 1. Mobile Home discovery
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toBeVisible();
    await assertUntouchedLogos(page);

    const waFloat = page.locator('a[aria-label="Chat with Aakaaram Studio on WhatsApp"]');
    await expect(waFloat).toBeVisible();
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    // 2. Open mobile navigation drawer -> Shop All Products
    await page.locator('button[aria-label="Open navigation menu"]').click();
    await expect(page.getByRole('link', { name: 'Upload Your Design' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Track Order' })).toBeVisible();
    await page.getByRole('link', { name: 'Shop All Products' }).click();

    await expect(page.locator('h1').first()).toContainText('Shop All Creations');
    await assertNoHorizontalOverflow(page);

    // 3. Search & filter on mobile
    await page.getByPlaceholder('Search by product, material, or SKU...').fill('Ganesha');
    await expect(
      page.getByRole('heading', { name: /Faceted Matte Bronze Ganesha Idol/i })
    ).toBeVisible();

    await page.getByRole('button', { name: /Reset/i }).click();
    await page.locator('select').filter({ hasText: 'All Categories' }).selectOption('lamps-lighting');
    const lampCardLink = page
      .locator('a[href="/product/mandala-lattice-ambient-shadow-lamp"]')
      .first();
    await expect(lampCardLink).toBeVisible();
    await lampCardLink.click();

    // 4. Mobile Product Detail & customization
    await expect(page.locator('h1').first()).toContainText(
      'Sample: Mandala Lattice Ambient Shadow Lamp'
    );
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    // Verify optional mobile tap-to-zoom toggle if present (M2 enhancement)
    const galleryTapZoom = page.locator('button[aria-label*="zoom" i], [data-testid="mobile-zoom-toggle"]');
    if ((await galleryTapZoom.count()) > 0 && (await galleryTapZoom.first().isVisible())) {
      await galleryTapZoom.first().click();
      await assertNoHorizontalOverflow(page);
    }

    await page.getByRole('button', { name: /Studio Tall 28 cm/i }).click();
    await page.getByRole('button', { name: /Dimmable Warm \+ RGB Remote LED/i }).click();
    // 1599 + 400 + 250 = 2249
    await expect(page.getByText('₹2,249').first()).toBeVisible();

    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await expect(page.getByRole('heading', { name: /Your Bag \(1\)/i })).toBeVisible();
    await expect(page.getByText('₹2,249').first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // 5. Checkout via Direct Studio Order Confirmation (order_request)
    await page.getByRole('link', { name: 'Checkout' }).click();
    await expect(page.locator('h1').first()).toContainText('Checkout');
    await assertNoHorizontalOverflow(page);

    await fillCheckoutDelivery(page, {
      name: 'Priya Shah',
      phone: '9824012345',
      email: 'priya.t402@example.com',
      line1: '15 Navrangpura Cross Roads',
      city: 'Ahmedabad',
      state: 'Gujarat',
      pin: '380009',
    });

    await page
      .locator('label')
      .filter({ hasText: 'Direct Studio Order Confirmation' })
      .locator('input[type="radio"]')
      .check();

    await page.getByRole('button', { name: /Place Order/i }).click();

    // 6. Mobile Order Confirmation & OrderTimeline
    await page.waitForURL(/\/order-confirmation\/AAK-/);
    await expect(page.locator('h1').first()).toContainText('Thank You, Priya Shah!');
    await expect(page.getByText(/order request/i)).toBeVisible();
    await expect(page.getByText('Order Placed').first()).toBeVisible();
    await expect(page.getByText('Delivered').first()).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('T4-02 Mobile Storefront & Order Request');
  });

  test('T4-06: Mobile Customer Account Portal, Saved Addresses, Profile Update, Contact & Newsletter', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    // 1. Register customer on mobile
    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Register', exact: true }).click();
    await page.locator('div:has(> label:text-is("Full Name *")) input').fill('Neha Mehta');
    await page.getByPlaceholder('+91 98765 43210').fill('9811223344');
    await page.locator('input[type="email"]').fill('neha.t406@example.com');
    await page.locator('input[type="password"]').fill('InitialPass@2026');
    await page.locator('form button[type="submit"]').click();

    await expect(page.locator('h1').first()).toContainText('Hello, Neha Mehta');
    await assertNoHorizontalOverflow(page);

    // 2. Add 2 saved addresses
    await page.getByRole('button', { name: /^Addresses/i }).click();
    await page.getByPlaceholder('Label (Home/Studio)').fill('Home');
    await page.getByPlaceholder('Recipient Name').fill('Neha Mehta');
    await page.getByPlaceholder('Mobile Number').fill('9811223344');
    await page.getByPlaceholder('Address Line 1').fill('12 Bodakdev Gardens');
    await page.getByPlaceholder('City').fill('Ahmedabad');
    await page.getByPlaceholder('State').fill('Gujarat');
    await page.getByPlaceholder('PIN Code').fill('380054');
    await page.getByRole('button', { name: 'Save Address' }).click();
    await expect(page.getByText('Home — Neha Mehta')).toBeVisible();

    await page.getByPlaceholder('Label (Home/Studio)').fill('Studio');
    await page.getByPlaceholder('Recipient Name').fill('Neha Mehta');
    await page.getByPlaceholder('Mobile Number').fill('9811223344');
    await page.getByPlaceholder('Address Line 1').fill('88 Prahladnagar Trade Hub');
    await page.getByPlaceholder('City').fill('Ahmedabad');
    await page.getByPlaceholder('State').fill('Gujarat');
    await page.getByPlaceholder('PIN Code').fill('380015');
    await page.getByRole('button', { name: 'Save Address' }).click();
    await expect(page.getByText('Studio — Neha Mehta')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Addresses \(2\)/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // 3. Profile update (+ Change Password UI if M2 landed, otherwise verified via API)
    await page.getByRole('button', { name: /^Profile/i }).click();
    await page.locator('div:has(> label:text-is("Full Name")) input').fill('Neha Mehta-Patel');
    await page.locator('div:has(> label:text-is("Mobile Number")) input').fill('9811223399');
    await page.getByRole('button', { name: 'Save Profile' }).click();
    await expect(page.locator('h1').first()).toContainText('Hello, Neha Mehta-Patel');

    const currentPwdInput = page.locator(
      'input[placeholder*="Current" i], div:has(> label:has-text("Current Password")) input'
    );
    const newPwdInput = page.locator(
      'input[placeholder*="New Password" i], div:has(> label:has-text("New Password")) input'
    );
    if ((await currentPwdInput.count()) > 0 && (await newPwdInput.count()) > 0) {
      await currentPwdInput.first().fill('InitialPass@2026');
      await newPwdInput.first().fill('UpdatedPass@2026');
      const changePwdBtn = page.getByRole('button', { name: /Change Password|Update Password/i });
      if ((await changePwdBtn.count()) > 0) {
        await changePwdBtn.first().click();
      } else {
        await page.getByRole('button', { name: 'Save Profile' }).click();
      }
      await expect(page.getByText(/updated|changed/i).first()).toBeVisible();
    } else {
      // Exercise authenticated password change contract via API & verify login with new password
      const custApi = await E2EApiClient.create();
      try {
        expect((await custApi.login('neha.t406@example.com', 'InitialPass@2026')).status()).toBe(200);
        const pwdRes = await custApi.put('/api/auth/profile', {
          name: 'Neha Mehta-Patel',
          phone: '9811223399',
          current_password: 'InitialPass@2026',
          new_password: 'UpdatedPass@2026',
        });
        expect(pwdRes.status()).toBe(200);
        await custApi.logout();
        expect((await custApi.login('neha.t406@example.com', 'UpdatedPass@2026')).status()).toBe(200);
      } finally {
        await custApi.dispose();
      }
    }

    // 4. Contact form submission on mobile
    await page.goto('/contact', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toContainText('Contact Aakaaram Studio');
    await page.locator('div:has(> label:text-is("Your Name *")) input').fill('Neha Mehta-Patel');
    await page
      .locator('div:has(> label:text-is("Email Address *")) input')
      .fill('neha.t406@example.com');
    await page.locator('div:has(> label:text-is("Mobile Number")) input').fill('9811223399');
    await page.getByPlaceholder('Bulk order, product query...').fill('Wedding Return Gifts');
    await page.locator('form textarea').fill('Need 50 custom keychains by next month.');
    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(page.getByText(/thank you|received|message/i).first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // 5. Newsletter subscription on mobile Home
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByPlaceholder('Enter your email address...').fill('neha.t406@example.com');
    await page.getByRole('button', { name: 'Subscribe' }).click();
    await expect(page.getByText(/subscribed|dispatch|thank/i).first()).toBeVisible();

    // 6. FAQs accordion & Shipping Policy on mobile
    await page.goto('/faqs', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toContainText('Frequently Asked Questions');
    await page
      .getByRole('button', {
        name: /How long does it take to print and deliver a customized order/i,
      })
      .click();
    await expect(
      page.getByText(/Standard catalog items ship within 2–3 business days/i)
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.goto('/shipping-policy', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toContainText('Shipping & Delivery Policy');
    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);

    // 7. Admin verification of leads, newsletter & updated customer record
    const adminApi = await E2EApiClient.create();
    try {
      expect((await adminApi.loginAdmin()).status()).toBe(200);
      const subRes = await adminApi.get('/api/admin/subscribers');
      expect(subRes.status()).toBe(200);
      const subData = (await subRes.json()) as {
        subscribers: Array<{ email: string }>;
        contact_messages: Array<{ email: string; subject: string }>;
      };
      expect(subData.subscribers.some((s) => s.email === 'neha.t406@example.com')).toBe(true);
      expect(
        subData.contact_messages.some(
          (m) => m.email === 'neha.t406@example.com' && m.subject === 'Wedding Return Gifts'
        )
      ).toBe(true);

      const custRes = await adminApi.get('/api/admin/customers');
      expect(custRes.status()).toBe(200);
      const custData = (await custRes.json()) as {
        customers: Array<{ email: string; name: string }>;
      };
      expect(
        custData.customers.some(
          (c) => c.email === 'neha.t406@example.com' && c.name === 'Neha Mehta-Patel'
        )
      ).toBe(true);
    } finally {
      await adminApi.dispose();
    }

    guard.assertClean('T4-06 Mobile Account, Contact & Content');
  });
});
