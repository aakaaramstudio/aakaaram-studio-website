import crypto from 'node:crypto';
import fs from 'node:fs';
import { expect, request, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { E2EApiClient } from '../helpers/api';
import {
  assertNoBrokenImages,
  assertNoHorizontalOverflow,
  attachConsoleGuard,
} from '../helpers/console-guard';
import { ADMIN_EMAIL, ADMIN_PASSWORD, resetDatabase } from '../helpers/db';
import { generateSampleFiles } from '../helpers/sample-files';

function isMobileProject(testInfo: TestInfo): boolean {
  return testInfo.project.name === 'mobile-chromium';
}

function fieldNearLabel(root: Page | Locator, labelPrefix: string): Locator {
  return root.locator('label', { hasText: new RegExp(`^${labelPrefix}`) }).locator('..').locator('input, textarea, select').first();
}

async function runUiInvariants(
  page: Page,
  label: string,
  guard: ReturnType<typeof attachConsoleGuard>
): Promise<void> {
  await assertNoBrokenImages(page);
  await assertNoHorizontalOverflow(page);
  guard.assertClean(label);
}

async function addItemViaBrowser(page: Page, slug = 'faceted-matte-bronze-ganesha-idol'): Promise<void> {
  await page.goto(`/product/${slug}`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.getByText(/Your Bag \(\d+\)/)).toBeVisible({ timeout: 10_000 });
}

async function fillCheckoutAddress(page: Page, overrides?: Partial<Record<string, string>>): Promise<void> {
  const vals = {
    name: 'Riya Sharma',
    phone: '9876543210',
    email: 'riya@example.com',
    line1: '42 Studio Lane, CG Road',
    city: 'Ahmedabad',
    state: 'Gujarat',
    pin: '380015',
    ...overrides,
  };
  await fieldNearLabel(page, 'Customer Name').fill(vals.name);
  await page.locator('input[placeholder="+91 98765 43210"]').fill(vals.phone);
  await fieldNearLabel(page, 'Email Address').fill(vals.email);
  await page.locator('input[placeholder="House / Flat No., Building, Street"]').fill(vals.line1);
  await fieldNearLabel(page, 'City').fill(vals.city);
  await fieldNearLabel(page, 'State').fill(vals.state);
  await page.locator('input[placeholder="380015"]').fill(vals.pin);
}

async function signInAdminUi(page: Page): Promise<void> {
  await page.goto('/admin', { waitUntil: 'networkidle' });
  await page.locator('input[type="email"]').fill(ADMIN_EMAIL);
  await page.locator('input[type="password"]').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Enter Admin Dashboard' }).click();
  await expect(page.locator('h1').first()).toContainText('Overview', { timeout: 15_000 });
}

test.describe('Tier 1 — Feature Coverage (F8–F13)', () => {
  // =========================================================================
  // F8: Checkout & Future-Ready Payments R3 (6 tests)
  // =========================================================================
  test.describe('F8 — Checkout & Future-Ready Payments (R3)', () => {
    test.beforeEach(async ({}, testInfo) => {
      if (isMobileProject(testInfo) && (testInfo.title.startsWith('F8-05') || testInfo.title.startsWith('F8-06'))) {
        return;
      }
      resetDatabase();
    });

    test('F8-01: Checkout defaults to non-online COD payment (Razorpay Coming Soon) and completes guest order', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);

      await addItemViaBrowser(page);
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await expect(page).toHaveURL(/\/checkout/);

      const codRadio = page.locator('label', { hasText: 'Cash on Delivery (COD)' }).locator('input[type="radio"]');
      await expect(codRadio).toBeChecked();

      const rzpRadio = page
        .locator('label', { hasText: 'Razorpay Online Payment' })
        .locator('input[type="radio"]');
      await expect(rzpRadio).toBeDisabled();
      await expect(page.getByText('Coming Soon')).toBeVisible();

      await fillCheckoutAddress(page);
      await page.getByRole('button', { name: /Place Order/i }).click();

      await expect(page).toHaveURL(/\/order-confirmation\/AAK-/);
      await expect(page.locator('h1').first()).toContainText('Thank You, Riya Sharma!');
      await expect(page.getByText('Order Placed').first()).toBeVisible();

      await runUiInvariants(page, 'F8-01 (/checkout default COD)', guard);
    });

    test('F8-02: Disabling COD in Admin settings defaults checkout to Direct Studio Order Confirmation', async ({
      page,
    }) => {
      const api = await E2EApiClient.create();
      try {
        expect((await api.loginAdmin()).status()).toBe(200);
        const sRes = await api.get('/api/admin/settings');
        const settings = ((await sRes.json()) as { settings: { payment: Record<string, unknown> } }).settings;
        expect(
          (
            await api.put('/api/admin/settings', {
              payment: {
                ...settings.payment,
                cod_enabled: false,
                order_request_enabled: true,
              },
            })
          ).status()
        ).toBe(200);
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await addItemViaBrowser(page);
      await page.goto('/checkout', { waitUntil: 'networkidle' });

      const orderReqRadio = page
        .locator('label', { hasText: 'Direct Studio Order Confirmation' })
        .locator('input[type="radio"]');
      await expect(orderReqRadio).toBeChecked();

      await fillCheckoutAddress(page, { name: 'Dev Mehta', email: 'dev@example.com' });
      await page.getByRole('button', { name: /Place Order/i }).click();

      await expect(page).toHaveURL(/\/order-confirmation\/AAK-/);
      await expect(page.getByText('ORDER REQUEST', { exact: false })).toBeVisible();

      await runUiInvariants(page, 'F8-02 (/checkout order_request)', guard);
    });

    test('F8-03: Enabling Manual UPI displays UPI ID/QR and completes order with 12-digit UTR reference', async ({
      page,
    }) => {
      const fixtures = generateSampleFiles();
      const api = await E2EApiClient.create();
      try {
        expect((await api.loginAdmin()).status()).toBe(200);
        const upRes = await api.uploadFile('/api/admin/upload', fixtures.validPng, 'image/png');
        expect(upRes.status()).toBe(201);
        const qrUrl = ((await upRes.json()) as { file: { url: string } }).file.url;

        const sRes = await api.get('/api/admin/settings');
        const settings = ((await sRes.json()) as { settings: { payment: Record<string, unknown> } }).settings;
        expect(
          (
            await api.put('/api/admin/settings', {
              payment: {
                ...settings.payment,
                cod_enabled: false,
                manual_upi_enabled: true,
                manual_upi_id: 'aakaaramstudio@okaxis',
                manual_upi_name: 'Aakaaram Studio',
                manual_upi_qr_url: qrUrl,
              },
            })
          ).status()
        ).toBe(200);
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await addItemViaBrowser(page);
      await page.goto('/checkout', { waitUntil: 'networkidle' });

      await expect(page.getByText('aakaaramstudio@okaxis')).toBeVisible();
      const utrInput = page.locator('input[placeholder="Enter 12-digit UPI UTR / Reference Number"]');
      await expect(utrInput).toBeVisible();
      await utrInput.fill('412345678901');

      await fillCheckoutAddress(page, { name: 'Neha Joshi', email: 'neha@example.com' });
      await page.getByRole('button', { name: /Place Order/i }).click();

      await expect(page).toHaveURL(/\/order-confirmation\/AAK-/);
      await expect(page.getByText('MANUAL UPI', { exact: false })).toBeVisible();

      await runUiInvariants(page, 'F8-03 (/checkout manual_upi)', guard);
    });

    test('F8-04: Configured COD fee updates checkout payable breakdown dynamically by payment method', async ({
      page,
    }) => {
      const api = await E2EApiClient.create();
      try {
        expect((await api.loginAdmin()).status()).toBe(200);
        const sRes = await api.get('/api/admin/settings');
        const settings = ((await sRes.json()) as { settings: { shipping: Record<string, unknown> } }).settings;
        expect(
          (
            await api.put('/api/admin/settings', {
              shipping: {
                ...settings.shipping,
                cod_fee_inr: 49,
              },
            })
          ).status()
        ).toBe(200);
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      // Ganesha ₹1,299 qualifies for free base shipping (>=999), so COD adds ₹49 -> ₹1,348
      await addItemViaBrowser(page, 'faceted-matte-bronze-ganesha-idol');
      await page.goto('/checkout', { waitUntil: 'networkidle' });

      await expect(page.getByText('₹1,348').first()).toBeVisible();

      const orderReqRadio = page
        .locator('label', { hasText: 'Direct Studio Order Confirmation' })
        .locator('input[type="radio"]');
      await orderReqRadio.click();
      await expect(page.getByText('₹1,299').first()).toBeVisible();

      await runUiInvariants(page, 'F8-04 (COD fee dynamic breakdown)', guard);
    });

    test('F8-05: Order placement atomically decrements stock_qty, flips out_of_stock at 0, and increments coupon usage', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Atomic inventory/coupon API test runs once on desktop project');

      const adminApi = await E2EApiClient.create();
      const buyerApi = await E2EApiClient.create();
      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);

        // Create in_stock product with stock_qty = 2
        const prodRes = await adminApi.post('/api/admin/products', {
          category_id: 1,
          sku: 'AAK-STK-002',
          name: 'Limited Stock Sculpture',
          description: 'Limited run sculpture for stock atomicity verification.',
          price_inr: 700,
          stock_status: 'in_stock',
          stock_qty: 2,
          is_published: true,
        });
        expect(prodRes.status()).toBe(201);
        const prodJson = (await prodRes.json()) as { id: number; slug: string };

        expect(
          (
            await buyerApi.post('/api/cart/items', {
              product_id: prodJson.id,
              quantity: 2,
            })
          ).status()
        ).toBe(201);
        expect((await buyerApi.post('/api/cart/coupon', { code: 'WELCOME10' })).status()).toBe(200);

        const orderRes = await buyerApi.post('/api/checkout/place-order', {
          customer_name: 'Vikram Rao',
          customer_email: 'vikram@example.com',
          customer_phone: '9876543210',
          address_line1: '10 Navrangpura',
          city: 'Ahmedabad',
          state: 'Gujarat',
          pin_code: '380009',
          payment_method: 'cod',
        });
        expect(orderRes.status()).toBe(201);

        // Product should now be stock_qty=0 and stock_status='out_of_stock'
        const checkProd = await adminApi.get(`/api/admin/products/${prodJson.id}`);
        const pData = ((await checkProd.json()) as { product: { stock_qty: number; stock_status: string } }).product;
        expect(pData.stock_qty).toBe(0);
        expect(pData.stock_status).toBe('out_of_stock');

        // Coupon used_count should now be 1
        const couponsJson = (await (await adminApi.get('/api/admin/coupons')).json()) as {
          coupons: Array<{ code: string; used_count: number }>;
        };
        const welcome = couponsJson.coupons.find((c) => c.code === 'WELCOME10');
        expect(welcome?.used_count).toBe(1);
      } finally {
        await adminApi.dispose();
        await buyerApi.dispose();
      }
    });

    test('F8-06: Razorpay verify endpoint rejects invalid signatures (400) and incomplete payloads (422)', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Razorpay verification API test runs once on desktop project');

      const api = await E2EApiClient.create();
      try {
        const incompleteRes = await api.post('/api/checkout/verify-razorpay', {
          order_number: 'AAK-20261130-ABCD',
        });
        expect(incompleteRes.status()).toBe(422);

        const badSigRes = await api.post('/api/checkout/verify-razorpay', {
          order_number: 'AAK-20261130-ABCD',
          razorpay_order_id: 'order_test_123',
          razorpay_payment_id: 'pay_test_123',
          razorpay_signature: 'tampered_signature',
        });
        expect(badSigRes.status()).toBe(400);

        // Compute valid HMAC with E2E secret -> reaches order lookup (404 for nonexistent order)
        const validSig = crypto
          .createHmac('sha256', 'rzp_test_secret_aakaaram_e2e')
          .update('order_test_123|pay_test_123')
          .digest('hex');
        const validSigUnknownOrder = await api.post('/api/checkout/verify-razorpay', {
          order_number: 'AAK-20261130-NONE',
          razorpay_order_id: 'order_test_123',
          razorpay_payment_id: 'pay_test_123',
          razorpay_signature: validSig,
        });
        expect(validSigUnknownOrder.status()).toBe(404);
      } finally {
        await api.dispose();
      }
    });
  });

  // =========================================================================
  // F9: Order Confirmation, 9-Stage Tracking & Printable Invoice (5 tests)
  // =========================================================================
  test.describe('F9 — Order Confirmation, 9-Stage Tracking & Invoice', () => {
    test.beforeEach(async ({}, testInfo) => {
      if (isMobileProject(testInfo) && (testInfo.title.startsWith('F9-04') || testInfo.title.startsWith('F9-05'))) {
        return;
      }
      resetDatabase();
    });

    async function createSampleOrderViaApi(): Promise<{ orderId: number; orderNumber: string; email: string }> {
      const api = await E2EApiClient.create();
      try {
        expect(
          (
            await api.post('/api/cart/items', {
              product_id: 4,
              quantity: 1,
              selected_color: 'Antique Bronze',
            })
          ).status()
        ).toBe(201);
        const res = await api.post('/api/checkout/place-order', {
          customer_name: 'Sanya Verma',
          customer_email: 'sanya@example.com',
          customer_phone: '9876543211',
          address_line1: '18 Satellite Road',
          city: 'Ahmedabad',
          state: 'Gujarat',
          pin_code: '380015',
          payment_method: 'cod',
        });
        expect(res.status()).toBe(201);
        const json = (await res.json()) as { order: { id: number; order_number: string } };
        return { orderId: json.order.id, orderNumber: json.order.order_number, email: 'sanya@example.com' };
      } finally {
        await api.dispose();
      }
    }

    test('F9-01: Order Confirmation renders itemized summary, timeline, and print-clean invoice layout', async ({
      page,
    }) => {
      const { orderNumber, email } = await createSampleOrderViaApi();
      const guard = attachConsoleGuard(page);

      await page.goto(`/order-confirmation/${orderNumber}?contact=${encodeURIComponent(email)}`, {
        waitUntil: 'networkidle',
      });

      await expect(page.locator('h1').first()).toContainText('Thank You, Sanya Verma!');
      await expect(page.getByText('Faceted Matte Bronze Ganesha Idol')).toBeVisible();
      await expect(page.getByText('Delivering To')).toBeVisible();
      await expect(page.getByRole('button', { name: /Print Invoice/i })).toBeVisible();

      await page.emulateMedia({ media: 'print' });
      await expect(page.getByRole('button', { name: /Print Invoice/i })).toBeHidden();
      await page.emulateMedia({ media: 'screen' });

      await runUiInvariants(page, 'F9-01 (/order-confirmation)', guard);
    });

    test('F9-02: /track-order displays 9-stage timeline, courier tracking, and Production & Dispatch Log', async ({
      page,
    }) => {
      const { orderId, orderNumber, email } = await createSampleOrderViaApi();

      const adminApi = await E2EApiClient.create();
      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);
        const updRes = await adminApi.put(`/api/admin/orders/${orderId}`, {
          order_status: 'shipped',
          courier_name: 'Delhivery',
          tracking_number: 'DEL-998877',
          status_note: 'Dispatched from Ahmedabad Studio',
        });
        expect(updRes.status()).toBe(200);
      } finally {
        await adminApi.dispose();
      }

      const guard = attachConsoleGuard(page);
      await page.goto('/track-order', { waitUntil: 'networkidle' });

      await page.locator('input[placeholder="Order ID (e.g. AAK-20261129-ABCD)"]').fill(orderNumber);
      await page.locator('input[placeholder="Email or Mobile Number"]').fill(email);
      await page.getByRole('button', { name: 'Track', exact: true }).click();

      await expect(page.getByText(`Order #${orderNumber}`)).toBeVisible();
      await expect(page.getByText(/Delhivery.*DEL-998877/)).toBeVisible();
      await expect(page.getByText('Production & Dispatch Log')).toBeVisible();
      await expect(page.getByText('Dispatched from Ahmedabad Studio')).toBeVisible();
      await expect(page.getByText('Printing in Progress')).toBeVisible();
      await expect(page.getByText('Delivered', { exact: true })).toBeVisible();

      await runUiInvariants(page, 'F9-02 (/track-order)', guard);
    });

    test('F9-03: /track-order prefills from URL query parameters (?order_number=&contact=)', async ({ page }) => {
      const { orderNumber, email } = await createSampleOrderViaApi();
      const guard = attachConsoleGuard(page);

      await page.goto(
        `/track-order?order_number=${encodeURIComponent(orderNumber)}&contact=${encodeURIComponent(email)}`,
        { waitUntil: 'networkidle' }
      );

      await expect(page.locator('input[placeholder="Order ID (e.g. AAK-20261129-ABCD)"]')).toHaveValue(orderNumber);
      await expect(page.locator('input[placeholder="Email or Mobile Number"]')).toHaveValue(email);
      await expect(page.getByText(`Order #${orderNumber}`)).toBeVisible();

      await runUiInvariants(page, 'F9-03 (/track-order URL prefill)', guard);
    });

    test('F9-04: All 9 sequential order lifecycle stages transition cleanly via Admin API', async ({}, testInfo) => {
      test.skip(isMobileProject(testInfo), '9-stage API lifecycle runs once on desktop project');

      const { orderId, orderNumber, email } = await createSampleOrderViaApi();
      const adminApi = await E2EApiClient.create();
      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);

        const stages = [
          'payment_confirmed',
          'processing',
          'printing_in_progress',
          'quality_check',
          'packed',
          'shipped',
          'out_for_delivery',
          'delivered',
        ];
        for (const st of stages) {
          const res = await adminApi.put(`/api/admin/orders/${orderId}`, {
            order_status: st,
            status_note: `Stage reached: ${st}`,
          });
          expect(res.status()).toBe(200);
        }

        const trackRes = await adminApi.get(
          `/api/orders/track?order_number=${encodeURIComponent(orderNumber)}&contact=${encodeURIComponent(email)}`
        );
        expect(trackRes.status()).toBe(200);
        const trackJson = (await trackRes.json()) as {
          order: { order_status: string; status_history: Array<{ status: string }> };
        };
        expect(trackJson.order.order_status).toBe('delivered');
        expect(trackJson.order.status_history.length).toBeGreaterThanOrEqual(9);
      } finally {
        await adminApi.dispose();
      }
    });

    test('F9-05: Admin cancelling an in_stock order restores stock_qty and blocks reopening cancelled orders', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Cancel stock-restore API test runs once on desktop project');

      const { orderId } = await createSampleOrderViaApi();
      const adminApi = await E2EApiClient.create();
      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);

        // Product 4 started at 14 -> after order of 1 it is 13
        const beforeCancel = ((await (await adminApi.get('/api/admin/products/4')).json()) as {
          product: { stock_qty: number };
        }).product;
        expect(beforeCancel.stock_qty).toBe(13);

        const cancelRes = await adminApi.put(`/api/admin/orders/${orderId}`, {
          order_status: 'cancelled',
          status_note: 'Cancelled by studio test',
        });
        expect(cancelRes.status()).toBe(200);

        const afterCancel = ((await (await adminApi.get('/api/admin/products/4')).json()) as {
          product: { stock_qty: number };
        }).product;
        expect(afterCancel.stock_qty).toBe(14);

        const reopenRes = await adminApi.put(`/api/admin/orders/${orderId}`, {
          order_status: 'processing',
        });
        expect(reopenRes.status()).toBe(422);
      } finally {
        await adminApi.dispose();
      }
    });
  });

  // =========================================================================
  // F10: Auth, Account, Addresses, Password Reset & Role Isolation (6 tests)
  // =========================================================================
  test.describe('F10 — Auth, Account, Addresses, Password Reset & RBAC', () => {
    test.beforeEach(async ({}, testInfo) => {
      if (isMobileProject(testInfo) && testInfo.title.startsWith('F10-06')) {
        return;
      }
      resetDatabase();
    });

    test('F10-01: Customer registers on /account, views dashboard tabs, signs out, and signs back in', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/account', { waitUntil: 'networkidle' });

      await page.getByRole('button', { name: 'Register', exact: true }).click();
      await fieldNearLabel(page, 'Full Name').fill('Ananya Shah');
      await page.locator('input[type="tel"]').fill('9876511223');
      await page.locator('input[type="email"]').fill('ananya@example.com');
      await page.locator('input[type="password"]').fill('StrongPass@123');
      await page.getByRole('button', { name: 'Create Account' }).click();

      await expect(page.locator('h1').first()).toContainText('Hello, Ananya Shah');
      await expect(page.getByRole('button', { name: /Orders \(/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Custom Quotes/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Addresses/i })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Profile', exact: true })).toBeVisible();

      await page.getByRole('button', { name: /Sign Out/i }).click();
      await expect(page.locator('h1').first()).toContainText('Welcome Back');

      await page.locator('input[type="email"]').fill('ananya@example.com');
      await page.locator('input[type="password"]').fill('StrongPass@123');
      await page.getByRole('button', { name: 'Sign In', exact: true }).click();
      await expect(page.locator('h1').first()).toContainText('Hello, Ananya Shah');

      await runUiInvariants(page, 'F10-01 (/account auth)', guard);
    });

    test('F10-02: Saved address CRUD auto-fills /checkout and deletes cleanly from /account', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/account', { waitUntil: 'networkidle' });

      await page.getByRole('button', { name: 'Register', exact: true }).click();
      await fieldNearLabel(page, 'Full Name').fill('Karan Kapoor');
      await page.locator('input[type="email"]').fill('karan@example.com');
      await page.locator('input[type="password"]').fill('Password@123');
      await page.getByRole('button', { name: 'Create Account' }).click();
      await expect(page.locator('h1').first()).toContainText('Hello, Karan Kapoor');

      await page.getByRole('button', { name: /Addresses/i }).click();
      await page.locator('input[placeholder="Label (Home/Studio)"]').fill('Studio');
      await page.locator('input[placeholder="Recipient Name"]').fill('Karan Kapoor');
      await page.locator('input[placeholder="Mobile Number"]').fill('9876540001');
      await page.locator('input[placeholder="Address Line 1"]').fill('77 Prahlad Nagar');
      await page.locator('input[placeholder="City"]').fill('Ahmedabad');
      await page.locator('input[placeholder="State"]').fill('Gujarat');
      await page.locator('input[placeholder="PIN Code"]').fill('380015');
      await page.getByRole('button', { name: 'Save Address' }).click();

      await expect(page.getByText('Studio — Karan Kapoor')).toBeVisible();

      // Verify quick-fill on /checkout
      await addItemViaBrowser(page);
      await page.goto('/checkout', { waitUntil: 'networkidle' });
      await expect(page.locator('input[placeholder="House / Flat No., Building, Street"]')).toHaveValue(
        '77 Prahlad Nagar'
      );

      // Delete address
      await page.goto('/account', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /Addresses/i }).click();
      await page.locator('.studio-card', { hasText: 'Studio — Karan Kapoor' }).locator('button').click();
      await expect(page.getByText('Studio — Karan Kapoor')).toHaveCount(0);

      await runUiInvariants(page, 'F10-02 (addresses CRUD)', guard);
    });

    test('F10-03: Customer updates profile and changes password, then logs in with new password', async ({ page }) => {
      const api = await E2EApiClient.create();
      try {
        expect(
          (
            await api.registerCustomer({
              name: 'Priya Singh',
              email: 'priya@example.com',
              password: 'OldPassword@123',
              phone: '9876500000',
            })
          ).status()
        ).toBe(201);
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await page.goto('/account', { waitUntil: 'networkidle' });
      await page.locator('input[type="email"]').fill('priya@example.com');
      await page.locator('input[type="password"]').fill('OldPassword@123');
      await page.getByRole('button', { name: 'Sign In', exact: true }).click();
      await expect(page.locator('h1').first()).toContainText('Hello, Priya Singh');

      await page.getByRole('button', { name: 'Profile', exact: true }).click();
      await fieldNearLabel(page, 'Full Name').fill('Priya Singhania');
      await page.getByRole('button', { name: 'Save Profile' }).click();
      await expect(page.locator('h1').first()).toContainText('Hello, Priya Singhania');

      const passwordInputs = page.locator('input[type="password"]');
      await expect(passwordInputs.first()).toBeVisible();
      await passwordInputs.nth(0).fill('OldPassword@123');
      await passwordInputs.nth(1).fill('NewPassword@456');
      if ((await passwordInputs.count()) >= 3) {
        await passwordInputs.nth(2).fill('NewPassword@456');
      }
      await page.getByRole('button', { name: /Update Password|Change Password/i }).click();

      await page.getByRole('button', { name: /Sign Out/i }).click();
      await page.locator('input[type="email"]').fill('priya@example.com');
      await page.locator('input[type="password"]').fill('NewPassword@456');
      await page.getByRole('button', { name: 'Sign In', exact: true }).click();
      await expect(page.locator('h1').first()).toContainText('Hello, Priya Singhania');

      await runUiInvariants(page, 'F10-03 (profile & change password)', guard);
    });

    test('F10-04: Forgot and Reset Password flow resets credentials via token and allows sign-in', async ({
      page,
    }) => {
      const api = await E2EApiClient.create();
      try {
        expect(
          (
            await api.registerCustomer({
              name: 'Reset User',
              email: 'reset@example.com',
              password: 'InitialPass@123',
            })
          ).status()
        ).toBe(201);
        await api.logout();

        const forgotRes = await api.post('/api/auth/forgot-password', { email: 'reset@example.com' });
        expect(forgotRes.status()).toBe(200);
        const forgotJson = (await forgotRes.json()) as { dev_reset_token?: string };
        expect(forgotJson.dev_reset_token).toBeTruthy();

        const resetRes = await api.post('/api/auth/reset-password', {
          token: forgotJson.dev_reset_token,
          password: 'ResetPass@789',
        });
        expect(resetRes.status()).toBe(200);
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await page.goto('/account', { waitUntil: 'networkidle' });
      await expect(page.getByRole('button', { name: /Forgot/i })).toBeVisible();
      await page.locator('input[type="email"]').fill('reset@example.com');
      await page.locator('input[type="password"]').fill('ResetPass@789');
      await page.getByRole('button', { name: 'Sign In', exact: true }).click();
      await expect(page.locator('h1').first()).toContainText('Hello, Reset User');

      await runUiInvariants(page, 'F10-04 (forgot/reset password)', guard);
    });

    test('F10-05: Customer views past order and opens Track & Invoice detail card on /account', async ({ page }) => {
      const api = await E2EApiClient.create();
      let orderNumber = '';
      try {
        expect(
          (
            await api.registerCustomer({
              name: 'Order History User',
              email: 'orders@example.com',
              password: 'Password@123',
              phone: '9876543219',
            })
          ).status()
        ).toBe(201);
        expect(
          (
            await api.post('/api/cart/items', {
              product_id: 4,
              quantity: 1,
              selected_color: 'Antique Bronze',
            })
          ).status()
        ).toBe(201);
        const ordRes = await api.post('/api/checkout/place-order', {
          customer_name: 'Order History User',
          customer_email: 'orders@example.com',
          customer_phone: '9876543219',
          address_line1: '12 Sindhu Bhavan Road',
          city: 'Ahmedabad',
          state: 'Gujarat',
          pin_code: '380054',
          payment_method: 'cod',
        });
        expect(ordRes.status()).toBe(201);
        orderNumber = ((await ordRes.json()) as { order: { order_number: string } }).order.order_number;
      } finally {
        await api.dispose();
      }

      const guard = attachConsoleGuard(page);
      await page.goto('/account', { waitUntil: 'networkidle' });
      await page.locator('input[type="email"]').fill('orders@example.com');
      await page.locator('input[type="password"]').fill('Password@123');
      await page.getByRole('button', { name: 'Sign In', exact: true }).click();

      await expect(page.getByText(`#${orderNumber}`)).toBeVisible();
      await page.getByRole('button', { name: 'Track & Invoice' }).click();
      await expect(page.getByText(`INVOICE • ORDER #${orderNumber}`)).toBeVisible();
      await expect(page.getByRole('button', { name: /Download \/ Print Invoice/i })).toBeVisible();

      await runUiInvariants(page, 'F10-05 (account order invoice)', guard);
    });

    test('F10-06: Admin RBAC blocks unauthenticated (401) and non-admin customer (403) requests to /api/admin/*', async (
      {},
      testInfo
    ) => {
      test.skip(isMobileProject(testInfo), 'Admin RBAC API test runs once on desktop project');

      const anonApi = await E2EApiClient.create();
      const custApi = await E2EApiClient.create();
      try {
        expect((await anonApi.get('/api/admin/overview')).status()).toBe(401);
        expect((await anonApi.get('/api/admin/settings')).status()).toBe(401);

        expect(
          (
            await custApi.registerCustomer({
              name: 'Non Admin',
              email: 'nonadmin@example.com',
              password: 'Password@123',
            })
          ).status()
        ).toBe(201);

        expect((await custApi.get('/api/admin/overview')).status()).toBe(403);
        expect((await custApi.get('/api/admin/orders')).status()).toBe(403);
        expect(
          (
            await custApi.post('/api/admin/coupons', {
              code: 'HACK50',
              discount_type: 'percent',
              discount_value: 50,
            })
          ).status()
        ).toBe(403);
      } finally {
        await anonApi.dispose();
        await custApi.dispose();
      }
    });
  });

  // =========================================================================
  // F11: Content, Contact, FAQs, Policies & Newsletter (5 tests)
  // =========================================================================
  test.describe('F11 — Content, Contact, FAQs, Policies & Newsletter', () => {
    test.beforeEach(() => {
      resetDatabase();
    });

    test('F11-01: /about renders studio story and CTAs cleanly across viewports', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/about', { waitUntil: 'networkidle' });

      await expect(page.locator('h1').first()).toContainText('Where Digital Geometry Meets Tactile Craft.');
      await expect(page.getByRole('link', { name: /Explore Creations/i })).toHaveAttribute('href', '/shop');
      await expect(page.getByRole('link', { name: /Start Custom Project/i })).toHaveAttribute(
        'href',
        '/custom-request'
      );

      await runUiInvariants(page, 'F11-01 (/about)', guard);
    });

    test('F11-02: /contact submits contact message and stores it for Admin Inbox & Leads', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/contact', { waitUntil: 'networkidle' });

      await expect(page.locator('h1').first()).toContainText('Contact Aakaaram Studio');
      await fieldNearLabel(page, 'Your Name').fill('Arjun Malhotra');
      await fieldNearLabel(page, 'Email Address').fill('arjun@example.com');
      await fieldNearLabel(page, 'Mobile Number').fill('9876543222');
      await page.locator('input[placeholder="Bulk order, product query..."]').fill('Corporate Gift Inquiry');
      await fieldNearLabel(page, 'Message').fill('Looking for 50 custom dual-tone desk organizers.');
      await page.getByRole('button', { name: 'Send Message' }).click();

      await expect(page.getByText(/Your message has been received/i)).toBeVisible();

      const adminApi = await E2EApiClient.create();
      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);
        const subJson = (await (await adminApi.get('/api/admin/subscribers')).json()) as {
          contact_messages: Array<{ email: string; subject: string }>;
        };
        expect(subJson.contact_messages.some((m) => m.email === 'arjun@example.com')).toBe(true);
      } finally {
        await adminApi.dispose();
      }

      await runUiInvariants(page, 'F11-02 (/contact)', guard);
    });

    test('F11-03: /faqs renders accordion items with first open and toggles questions interactively', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/faqs', { waitUntil: 'networkidle' });

      await expect(page.locator('h1').first()).toContainText('Frequently Asked Questions');
      await expect(page.getByText(/eco-conscious plant-based PLA\+/)).toBeVisible();

      await page.getByRole('button', { name: /Can I upload my own STL/i }).click();
      await expect(page.getByText(/Imagine It\. We'll Print It\./)).toBeVisible();

      await runUiInvariants(page, 'F11-03 (/faqs)', guard);
    });

    test('F11-04: All 4 policy pages render expected headings cleanly', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      const policies: Array<[string, string]> = [
        ['/shipping-policy', 'Shipping & Delivery Policy'],
        ['/return-policy', 'Return & Refund Policy'],
        ['/privacy-policy', 'Privacy Policy'],
        ['/terms', 'Terms & Conditions'],
      ];

      for (const [route, expectedHeading] of policies) {
        await page.goto(route, { waitUntil: 'networkidle' });
        await expect(page.locator('h1').first()).toContainText(expectedHeading);
        await runUiInvariants(page, `F11-04 (${route})`, guard);
      }
    });

    test('F11-05: Newsletter form on / subscribes email and persists in Admin subscribers', async ({ page }) => {
      const guard = attachConsoleGuard(page);
      await page.goto('/', { waitUntil: 'networkidle' });

      const emailInput = page.locator('input[placeholder="Enter your email address..."]');
      await emailInput.fill('dispatch@example.com');
      await page.getByRole('button', { name: 'Subscribe', exact: true }).click();
      await expect(page.getByText(/Thank you for subscribing/i)).toBeVisible();

      const adminApi = await E2EApiClient.create();
      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);
        const subJson = (await (await adminApi.get('/api/admin/subscribers')).json()) as {
          subscribers: Array<{ email: string }>;
        };
        expect(subJson.subscribers.some((s) => s.email === 'dispatch@example.com')).toBe(true);
      } finally {
        await adminApi.dispose();
      }

      await runUiInvariants(page, 'F11-05 (newsletter)', guard);
    });
  });

  // =========================================================================
  // F12: Admin Dashboard & CMS CRUD (6 tests)
  // =========================================================================
  test.describe('F12 — Admin Dashboard & CMS CRUD', () => {
    test.beforeEach(() => {
      resetDatabase();
    });

    test('F12-01: Admin sign-in gate displays KPIs and switches cleanly across all 10 dashboard tabs', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await signInAdminUi(page);

      await expect(page.getByText('Total Sales')).toBeVisible();
      await expect(page.getByText('Total Products')).toBeVisible();

      const tabs = [
        'Products',
        'Orders',
        'Custom Quotes',
        'Categories',
        'Coupons',
        'Customers',
        'Banners',
        'Inbox & Leads',
        'Settings',
        'Overview',
      ];
      for (const tabLabel of tabs) {
        await page.locator('aside nav button', { hasText: tabLabel }).click();
        await expect(page.locator('h1').first()).toContainText(tabLabel);
      }

      await runUiInvariants(page, 'F12-01 (admin tabs)', guard);
    });

    test('F12-02: Admin Products tab creates, edits, verifies on storefront, and deletes a product', async ({
      page,
    }) => {
      const guard = attachConsoleGuard(page);
      await signInAdminUi(page);
      await page.locator('aside nav button', { hasText: 'Products' }).click();

      await page.getByRole('button', { name: 'Add Product' }).click();
      await fieldNearLabel(page, 'Product Name').fill('E2E Studio Brass Pen Stand');
      await fieldNearLabel(page, 'SKU').fill('AAK-E2E-901');
      await fieldNearLabel(page, 'Price \\(INR').fill('899');
      await fieldNearLabel(page, 'Full Description').fill('Architectural ribbed pen stand created in Admin E2E.');
      await page.getByRole('button', { name: 'Save Product' }).click();

      await expect(page.getByText('E2E Studio Brass Pen Stand')).toBeVisible({ timeout: 10_000 });

      // Edit product
      const row = page.locator('tr', { hasText: 'E2E Studio Brass Pen Stand' });
      await row.locator('button[title="Edit"]').click();
      await fieldNearLabel(page, 'Price \\(INR').fill('949');
      await page.getByRole('button', { name: 'Save Product' }).click();
      await expect(page.locator('tr', { hasText: 'E2E Studio Brass Pen Stand' })).toContainText('₹949');

      // Verify on /shop
      await page.goto('/shop?q=AAK-E2E-901', { waitUntil: 'networkidle' });
      await expect(page.getByText('E2E Studio Brass Pen Stand')).toBeVisible();

      // Delete product
      await signInAdminUi(page);
      await page.locator('aside nav button', { hasText: 'Products' }).click();
      page.once('dialog', (dialog) => dialog.accept());
      await page.locator('tr', { hasText: 'E2E Studio Brass Pen Stand' }).locator('button[title="Delete"]').click();
      await expect(page.locator('tr', { hasText: 'E2E Studio Brass Pen Stand' })).toHaveCount(0);

      await runUiInvariants(page, 'F12-02 (admin products CRUD)', guard);
    });

    test('F12-03: Admin Orders tab updates order stage, courier, tracking number, and timeline note', async ({
      page,
    }) => {
      const buyerApi = await E2EApiClient.create();
      let orderNumber = '';
      try {
        expect(
          (
            await buyerApi.post('/api/cart/items', {
              product_id: 4,
              quantity: 1,
              selected_color: 'Antique Bronze',
            })
          ).status()
        ).toBe(201);
        const ordRes = await buyerApi.post('/api/checkout/place-order', {
          customer_name: 'Admin Order Test',
          customer_email: 'adminorder@example.com',
          customer_phone: '9876543215',
          address_line1: '55 SG Highway',
          city: 'Ahmedabad',
          state: 'Gujarat',
          pin_code: '380054',
          payment_method: 'cod',
        });
        orderNumber = ((await ordRes.json()) as { order: { order_number: string } }).order.order_number;
      } finally {
        await buyerApi.dispose();
      }

      const guard = attachConsoleGuard(page);
      await signInAdminUi(page);
      await page.locator('aside nav button', { hasText: 'Orders' }).click();

      await page.locator('input[placeholder="Search order ID, name, email, or mobile..."]').fill(orderNumber);
      await page.locator('tr', { hasText: orderNumber }).getByRole('button', { name: 'Inspect & Update' }).click();

      await fieldNearLabel(page, 'Order Status Stage').selectOption('printing_in_progress');
      await fieldNearLabel(page, 'Courier Name').fill('BlueDart');
      await fieldNearLabel(page, 'Tracking Number').fill('BD-554433');
      await fieldNearLabel(page, 'Timeline Log Note').fill('Printing started on Prusa MK4');
      await page.getByRole('button', { name: 'Save Order Update' }).click();

      await expect(page.locator('tr', { hasText: orderNumber })).toContainText(/printing in progress/i);

      await runUiInvariants(page, 'F12-03 (admin orders update)', guard);
    });

    test('F12-04: Admin Custom Quotes tab quotes an inquiry and customer sees quotation in /account', async ({
      page,
    }) => {
      const custApi = await E2EApiClient.create();
      let inqNumber = '';
      try {
        expect(
          (
            await custApi.registerCustomer({
              name: 'Quote Customer',
              email: 'quotecust@example.com',
              password: 'Password@123',
              phone: '9876500111',
            })
          ).status()
        ).toBe(201);
        const inqRes = await custApi.post('/api/inquiries', {
          name: 'Quote Customer',
          phone: '9876500111',
          email: 'quotecust@example.com',
          description: 'Need custom 3D-printed architectural scale dome.',
          material: 'PLA+',
          quantity: 1,
        });
        expect(inqRes.status()).toBe(201);
        inqNumber = ((await inqRes.json()) as { inquiry: { inquiry_number: string } }).inquiry.inquiry_number;
      } finally {
        await custApi.dispose();
      }

      const guard = attachConsoleGuard(page);
      await signInAdminUi(page);
      await page.locator('aside nav button', { hasText: 'Custom Quotes' }).click();

      const card = page.locator('.studio-card', { hasText: inqNumber });
      await expect(card).toBeVisible();
      await fieldNearLabel(card, 'Status').selectOption('quoted');
      await fieldNearLabel(card, 'Quotation').fill('2450');
      await fieldNearLabel(card, 'Admin Notes').fill('Includes matte bronze finishing');
      await card.getByRole('button', { name: 'Save Quote' }).click();
      await expect(page.getByText(/Inquiry quotation & status updated/i)).toBeVisible();

      // Verify customer sees quote in /account
      await page.goto('/account', { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /Sign Out/i }).click();
      await page.locator('input[type="email"]').fill('quotecust@example.com');
      await page.locator('input[type="password"]').fill('Password@123');
      await page.getByRole('button', { name: 'Sign In', exact: true }).click();
      await page.getByRole('button', { name: /Custom Quotes/i }).click();

      await expect(page.getByText('₹2,450')).toBeVisible();
      await expect(page.getByText('Includes matte bronze finishing')).toBeVisible();

      await runUiInvariants(page, 'F12-04 (admin inquiry quote)', guard);
    });

    test('F12-05: Admin Categories, Coupons & Customers tabs create entities and disable customer login', async ({
      page,
    }) => {
      const regApi = await E2EApiClient.create();
      try {
        expect(
          (
            await regApi.registerCustomer({
              name: 'Toggle Target',
              email: 'toggle@example.com',
              password: 'Password@123',
            })
          ).status()
        ).toBe(201);
      } finally {
        await regApi.dispose();
      }

      const guard = attachConsoleGuard(page);
      await signInAdminUi(page);

      // Categories
      await page.locator('aside nav button', { hasText: 'Categories' }).click();
      await page.locator('input[placeholder="Category Name"]').fill('Architectural Planters');
      await page.getByRole('button', { name: 'Save Category' }).click();
      await expect(page.getByText('Architectural Planters')).toBeVisible();

      // Coupons
      await page.locator('aside nav button', { hasText: 'Coupons' }).click();
      await page.locator('input[placeholder="CODE (e.g. FESTIVE15)"]').fill('STUDIO25');
      await page.locator('input[placeholder="Value"]').fill('25');
      await page.getByRole('button', { name: 'Create Coupon' }).click();
      await expect(page.getByText('STUDIO25')).toBeVisible();

      // Customers -> Disable Toggle Target
      await page.locator('aside nav button', { hasText: 'Customers' }).click();
      const custRow = page.locator('tr', { hasText: 'toggle@example.com' });
      await custRow.getByRole('button', { name: 'Active' }).click();
      await expect(custRow.getByRole('button', { name: 'Disabled' })).toBeVisible();

      const verifyApi = await E2EApiClient.create();
      try {
        expect((await verifyApi.login('toggle@example.com', 'Password@123')).status()).toBe(403);
      } finally {
        await verifyApi.dispose();
      }

      await runUiInvariants(page, 'F12-05 (categories/coupons/customers)', guard);
    });

    test('F12-06: Admin Banners CRUD, Contact status workflow, Subscriber deletion, and Settings persistence', async ({
      page,
    }) => {
      const pubApi = await E2EApiClient.create();
      try {
        expect((await pubApi.post('/api/newsletter', { email: 'subdel@example.com' })).status()).toBe(201);
        expect(
          (
            await pubApi.post('/api/contact', {
              name: 'Contact Lead',
              email: 'lead@example.com',
              subject: 'Wholesale',
              message: 'Interested in wholesale pricing.',
            })
          ).status()
        ).toBe(201);
      } finally {
        await pubApi.dispose();
      }

      const adminApi = await E2EApiClient.create();
      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);

        // Banner CRUD
        const bCreate = await adminApi.post('/api/admin/banners', {
          slot: 'announcement',
          title: 'Festive Studio Drop Live',
          is_active: true,
          sort_order: 1,
        });
        expect(bCreate.status()).toBe(201);
        const bannerId = ((await bCreate.json()) as { id: number }).id;

        expect(
          (
            await adminApi.put(`/api/admin/banners/${bannerId}`, {
              slot: 'announcement',
              title: 'Festive Studio Drop Updated',
              is_active: true,
              sort_order: 1,
            })
          ).status()
        ).toBe(200);
        expect((await adminApi.delete(`/api/admin/banners/${bannerId}`)).status()).toBe(200);

        // Contact status workflow & subscriber deletion
        const subsRes = await adminApi.get('/api/admin/subscribers');
        const subsJson = (await subsRes.json()) as {
          subscribers: Array<{ id: number; email: string }>;
          contact_messages: Array<{ id: number; email: string }>;
        };
        const sub = subsJson.subscribers.find((s) => s.email === 'subdel@example.com');
        const msg = subsJson.contact_messages.find((m) => m.email === 'lead@example.com');
        expect(sub).toBeDefined();
        expect(msg).toBeDefined();

        expect((await adminApi.put(`/api/admin/contact-messages/${msg!.id}`, { status: 'replied' })).status()).toBe(200);
        expect((await adminApi.put(`/api/admin/contact-messages/${msg!.id}`, { status: 'archived' })).status()).toBe(200);
        expect((await adminApi.delete(`/api/admin/subscribers/${sub!.id}`)).status()).toBe(200);
      } finally {
        await adminApi.dispose();
      }

      const guard = attachConsoleGuard(page);
      await signInAdminUi(page);
      await page.locator('aside nav button', { hasText: 'Settings' }).click();
      await page.locator('input[placeholder="Brand Name"]').fill('Aakaaram Studio India');
      await page.getByRole('button', { name: 'Save All Studio Settings' }).click();
      await expect(page.getByText('Studio settings saved.')).toBeVisible();

      await runUiInvariants(page, 'F12-06 (banners/leads/settings)', guard);
    });
  });

  // =========================================================================
  // F13: Server Security & Private File Auth (5 tests)
  // =========================================================================
  test.describe('F13 — Server Security, Private File Auth, CSRF & Rate Limiting', () => {
    test.beforeEach(async ({}, testInfo) => {
      test.skip(isMobileProject(testInfo), 'Server security API tests run once on desktop project');
      resetDatabase();
    });

    test.afterAll(() => {
      resetDatabase();
    });

    test('F13-01: Private inquiries/ files enforce ownership/token/admin authorization (401/403/200)', async () => {
      const fixtures = generateSampleFiles();
      const ownerApi = await E2EApiClient.create();
      const otherApi = await E2EApiClient.create();
      const anonApi = await E2EApiClient.create();
      const adminApi = await E2EApiClient.create();

      try {
        expect(
          (
            await ownerApi.registerCustomer({
              name: 'File Owner',
              email: 'fileowner@example.com',
              password: 'Password@123',
            })
          ).status()
        ).toBe(201);
        expect(
          (
            await otherApi.registerCustomer({
              name: 'Other User',
              email: 'otheruser@example.com',
              password: 'Password@123',
            })
          ).status()
        ).toBe(201);
        expect((await adminApi.loginAdmin()).status()).toBe(200);

        const upRes = await ownerApi.uploadFile('/api/uploads/inquiry', fixtures.validStl, 'application/sla');
        expect(upRes.status()).toBe(201);
        const { file } = (await upRes.json()) as {
          file: { stored_path: string; access_token: string };
        };

        expect(
          (
            await ownerApi.post('/api/inquiries', {
              name: 'File Owner',
              phone: '9876543210',
              email: 'fileowner@example.com',
              description: 'Private STL model bracket for testing file authorization.',
              files: [file],
            })
          ).status()
        ).toBe(201);

        const encodedPath = encodeURIComponent(file.stored_path);

        // Unauthenticated without token -> 401
        expect((await anonApi.get(`/api/files?path=${encodedPath}`)).status()).toBe(401);
        // Different authenticated customer -> 403
        expect((await otherApi.get(`/api/files?path=${encodedPath}`)).status()).toBe(403);
        // Signed access_token -> 200
        expect(
          (await anonApi.get(`/api/files?path=${encodedPath}&token=${encodeURIComponent(file.access_token)}`)).status()
        ).toBe(200);
        // Owning user session -> 200
        expect((await ownerApi.get(`/api/files?path=${encodedPath}`)).status()).toBe(200);
        // Admin session -> 200
        expect((await adminApi.get(`/api/files?path=${encodedPath}`)).status()).toBe(200);
      } finally {
        await ownerApi.dispose();
        await otherApi.dispose();
        await anonApi.dispose();
        await adminApi.dispose();
      }
    });

    test('F13-02: Private customization/ files allow matching cart token and reject unrelated shoppers', async () => {
      const fixtures = generateSampleFiles();
      const shopperApi = await E2EApiClient.create();
      const strangerApi = await E2EApiClient.create();

      try {
        const upRes = await shopperApi.uploadFile('/api/uploads/customization', fixtures.validPng, 'image/png');
        expect(upRes.status()).toBe(201);
        const { file } = (await upRes.json()) as {
          file: { stored_path: string; original_name: string };
        };

        // Attach uploaded file to Product 5 (Family Figurine) in shopper's guest cart
        const addRes = await shopperApi.post('/api/cart/items', {
          product_id: 5,
          quantity: 1,
          customizations: {
            figure_count: '2-figures',
            figurine_palette: 'ivory-terracotta',
          },
          uploaded_files: {
            reference_photo: file,
          },
        });
        expect(addRes.status()).toBe(201);

        const encodedPath = encodeURIComponent(file.stored_path);
        expect((await shopperApi.get(`/api/files?path=${encodedPath}`)).status()).toBe(200);
        expect((await strangerApi.get(`/api/files?path=${encodedPath}`)).status()).toBe(401);
      } finally {
        await shopperApi.dispose();
        await strangerApi.dispose();
      }
    });

    test('F13-03: Public catalog uploads serve with nosniff while path traversal and disallowed prefixes are blocked', async () => {
      const fixtures = generateSampleFiles();
      const adminApi = await E2EApiClient.create();
      const anonApi = await E2EApiClient.create();

      try {
        expect((await adminApi.loginAdmin()).status()).toBe(200);
        const csrf = await adminApi.getCsrfToken();
        const upRes = await adminApi.context.post('/api/admin/upload', {
          headers: { 'X-CSRF-Token': csrf },
          multipart: {
            bucket: 'banners',
            file: {
              name: 'banner-sample.png',
              mimeType: 'image/png',
              buffer: fs.readFileSync(fixtures.validPng),
            },
          },
        });
        expect(upRes.status()).toBe(201);
        const upJson = (await upRes.json()) as { file: { stored_path: string } };
        expect(upJson.file.stored_path).toMatch(/^banners\//);

        const pubFile = await anonApi.get(`/api/files?path=${encodeURIComponent(upJson.file.stored_path)}`);
        expect(pubFile.status()).toBe(200);
        expect(pubFile.headers()['x-content-type-options']).toBe('nosniff');

        const traversalRes = await anonApi.get('/api/files?path=../../secrets.e2e.php');
        expect(traversalRes.status()).toBe(404);

        const badPrefixRes = await anonApi.get('/api/files?path=unknown_bucket/file.png');
        expect(badPrefixRes.status()).toBe(403);
      } finally {
        await adminApi.dispose();
        await anonApi.dispose();
      }
    });

    test('F13-04: Double-submit CSRF rejects missing or mismatched X-CSRF-Token with 419 while logout remains exempt', async () => {
      const baseURL = process.env.E2E_BASE_URL || `http://127.0.0.1:${process.env.E2E_WEB_PORT || '14173'}`;
      const rawCtx = await request.newContext({ baseURL });
      try {
        // Establish csrf cookie without sending matching header
        const bootRes = await rawCtx.get('/api/bootstrap');
        expect(bootRes.status()).toBe(200);

        const missingCsrf = await rawCtx.post('/api/newsletter', {
          data: { email: 'nocsrf@example.com' },
        });
        expect(missingCsrf.status()).toBe(419);

        const wrongCsrf = await rawCtx.post('/api/newsletter', {
          data: { email: 'badcsrf@example.com' },
          headers: { 'X-CSRF-Token': '0'.repeat(64) },
        });
        expect(wrongCsrf.status()).toBe(419);

        // Logout succeeds even without X-CSRF-Token
        const logoutRes = await rawCtx.post('/api/auth/logout');
        expect(logoutRes.status()).toBe(200);
      } finally {
        await rawCtx.dispose();
      }
    });

    test('F13-05: Sliding-window rate limiter enforces 429 with Retry-After header after threshold exceeded', async () => {
      const api = await E2EApiClient.create();
      try {
        // auth_forgot_password limit is 5 requests per 300s
        for (let i = 1; i <= 5; i++) {
          const okRes = await api.post('/api/auth/forgot-password', {
            email: `rl${i}@example.com`,
          });
          expect(okRes.status()).toBe(200);
        }

        const throttled = await api.post('/api/auth/forgot-password', {
          email: 'rl6@example.com',
        });
        expect(throttled.status()).toBe(429);
        expect(Number(throttled.headers()['retry-after'] || '0')).toBeGreaterThan(0);
      } finally {
        await api.dispose();
      }
    });
  });
});
