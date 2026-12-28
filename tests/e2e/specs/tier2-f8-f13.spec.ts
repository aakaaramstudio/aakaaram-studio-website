import { createHmac } from 'node:crypto';
import { expect, request as playwrightRequest, test, type TestInfo } from '@playwright/test';
import { E2EApiClient } from '../helpers/api';
import {
  assertNoBrokenImages,
  assertNoHorizontalOverflow,
  attachConsoleGuard,
} from '../helpers/console-guard';
import { resetDatabase } from '../helpers/db';
import { generateSampleFiles } from '../helpers/sample-files';

function skipNonDesktopApi(testInfo: TestInfo): void {
  test.skip(
    testInfo.project.name !== 'desktop-chromium',
    'API/HTTP boundary & negative test executes once on desktop-chromium'
  );
}

const VALID_SHIPPING = {
  customer_name: 'Rohan Desai',
  customer_email: 'rohan@example.com',
  customer_phone: '9876543210',
  address_line1: '12 Heritage Residency, Navrangpura',
  city: 'Ahmedabad',
  state: 'Gujarat',
  pin_code: '380009',
};

// ============================================================================
// F8 — Checkout & Future-Ready Payments R3 (6 tests)
// ============================================================================
test.describe('Tier 2 — F8: Checkout & Payments R3 (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F8-01 [API]: Empty cart checkout is rejected with 422', async () => {
    const api = await E2EApiClient.create();
    try {
      const res = await api.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        payment_method: 'cod',
      });
      expect(res.status()).toBe(422);
      const data = (await res.json()) as { message: string };
      expect(data.message).toContain('Your cart is empty');
    } finally {
      await api.dispose();
    }
  });

  test('F8-02 [API]: stock_qty boundary rejects excess qty (422) and exact stock order flips product to out_of_stock', async () => {
    const api = await E2EApiClient.create();
    try {
      // Product 4 is in_stock with stock_qty = 14
      const overCart = await api.post('/api/cart/items', { product_id: 4, quantity: 15 });
      expect(overCart.status()).toBe(422);

      // Exact stock_qty = 14
      const okCart = await api.post('/api/cart/items', { product_id: 4, quantity: 14 });
      expect(okCart.status()).toBe(201);

      const orderRes = await api.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        payment_method: 'cod',
      });
      expect(orderRes.status()).toBe(201);

      // Product 4 must now be out_of_stock with stock_qty = 0
      const prodRes = await api.get('/api/products/faceted-matte-bronze-ganesha-idol');
      expect(prodRes.status()).toBe(200);
      const prodData = (await prodRes.json()) as {
        product: { stock_qty: number; stock_status: string };
      };
      expect(prodData.product.stock_qty).toBe(0);
      expect(prodData.product.stock_status).toBe('out_of_stock');

      // Subsequent cart add rejected
      const nextAdd = await api.post('/api/cart/items', { product_id: 4, quantity: 1 });
      expect(nextAdd.status()).toBe(422);
    } finally {
      await api.dispose();
    }
  });

  test('F8-03 [API]: Disabled payment methods (razorpay & manual_upi by default) are rejected with 422', async () => {
    const api = await E2EApiClient.create();
    try {
      await api.post('/api/cart/items', { product_id: 4, quantity: 1 });

      const rzpRes = await api.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        payment_method: 'razorpay',
      });
      expect(rzpRes.status()).toBe(422);
      expect(((await rzpRes.json()) as { message: string }).message).toContain('disabled');

      const upiRes = await api.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        payment_method: 'manual_upi',
        upi_utr_reference: '123456789012',
      });
      expect(upiRes.status()).toBe(422);
      expect(((await upiRes.json()) as { message: string }).message).toContain('disabled');
    } finally {
      await api.dispose();
    }
  });

  test('F8-04 [API]: Manual UPI rejects UTR < 6 chars (422) and accepts >= 6 chars (201 awaiting_verification)', async () => {
    const adminApi = await E2EApiClient.create();
    const guestApi = await E2EApiClient.create();
    try {
      await adminApi.loginAdmin();
      const sGet = await adminApi.get('/api/admin/settings');
      const sData = (await sGet.json()) as { settings: { payment: Record<string, unknown> } };
      await adminApi.put('/api/admin/settings', {
        payment: {
          ...sData.settings.payment,
          manual_upi_enabled: true,
        },
      });

      await guestApi.post('/api/cart/items', { product_id: 4, quantity: 1 });

      const shortUtr = await guestApi.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        payment_method: 'manual_upi',
        upi_utr_reference: '12345', // 5 chars
      });
      expect(shortUtr.status()).toBe(422);

      const validUtr = await guestApi.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        payment_method: 'manual_upi',
        upi_utr_reference: '123456', // exact 6-char boundary
      });
      expect(validUtr.status()).toBe(201);
      const orderJson = (await validUtr.json()) as { order: { payment_status: string } };
      expect(orderJson.order.payment_status).toBe('awaiting_verification');
    } finally {
      await adminApi.dispose();
      await guestApi.dispose();
    }
  });

  test('F8-05 [API]: Checkout validates 6-digit PIN/contact (422) and verify-razorpay rejects bad payload/signature/order', async () => {
    const api = await E2EApiClient.create();
    try {
      await api.post('/api/cart/items', { product_id: 4, quantity: 1 });

      for (const badPin of ['38001', '3800159', 'ABCDEF']) {
        const res = await api.post('/api/checkout/place-order', {
          ...VALID_SHIPPING,
          pin_code: badPin,
          payment_method: 'cod',
        });
        expect(res.status(), `Expected 422 for PIN ${badPin}`).toBe(422);
      }

      const badPhone = await api.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        customer_phone: '98765',
        payment_method: 'cod',
      });
      expect(badPhone.status()).toBe(422);

      // verify-razorpay negative cases
      const incomplete = await api.post('/api/checkout/verify-razorpay', {
        order_number: 'AAK-20261130-ABCD',
      });
      expect(incomplete.status()).toBe(422);

      const badSig = await api.post('/api/checkout/verify-razorpay', {
        order_number: 'AAK-20261130-ABCD',
        razorpay_order_id: 'order_test123',
        razorpay_payment_id: 'pay_test123',
        razorpay_signature: 'invalid_signature',
      });
      expect(badSig.status()).toBe(400);

      // Valid signature format against non-existent order -> 404
      const validSig = createHmac('sha256', 'rzp_test_secret_aakaaram_e2e')
        .update('order_nonexistent|pay_nonexistent')
        .digest('hex');
      const missingOrder = await api.post('/api/checkout/verify-razorpay', {
        order_number: 'AAK-00000000-NONE',
        razorpay_order_id: 'order_nonexistent',
        razorpay_payment_id: 'pay_nonexistent',
        razorpay_signature: validSig,
      });
      expect(missingOrder.status()).toBe(404);
    } finally {
      await api.dispose();
    }
  });

  test('F8-06 [UI]: /checkout shows empty-bag guard cleanly and disables Razorpay Coming Soon when cart has item', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/checkout', { waitUntil: 'networkidle' });
    await expect(page.getByText('Nothing to checkout yet')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Browse Shop' })).toBeVisible();

    await page.goto('/product/faceted-matte-bronze-ganesha-idol', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await expect(page.getByText('Added to your studio bag.')).toBeVisible();

    await page.goto('/checkout', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toContainText('Checkout');
    const rzpRadio = page.locator('input[type="radio"][name="pay"][value="razorpay"]');
    await expect(rzpRadio).toBeDisabled();
    await expect(page.getByText('Coming Soon')).toBeVisible();

    const codRadio = page.locator('input[type="radio"][name="pay"][value="cod"]');
    await expect(codRadio).toBeChecked();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Checkout empty guard & disabled Razorpay UI');
  });
});

// ============================================================================
// F9 — Order Confirmation, 9-Stage Tracking & Invoices (5 tests)
// ============================================================================
test.describe('Tier 2 — F9: Order Tracking, Transitions & Invoices (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F9-01 [API]: Unknown order tracking returns 404 and missing parameters return 422', async () => {
    const api = await E2EApiClient.create();
    try {
      const missingParams = await api.get('/api/orders/track?order_number=&contact=');
      expect(missingParams.status()).toBe(422);

      const unknownTrack = await api.get(
        '/api/orders/track?order_number=AAK-19990101-ZZZZ&contact=nobody@example.com'
      );
      expect(unknownTrack.status()).toBe(404);

      const unknownShow = await api.get('/api/orders/AAK-19990101-ZZZZ');
      expect(unknownShow.status()).toBe(404);
    } finally {
      await api.dispose();
    }
  });

  test('F9-02 [API]: Wrong contact on public track/show returns 403 and Customer B cannot read Customer A order', async () => {
    const custA = await E2EApiClient.create();
    const custB = await E2EApiClient.create();
    const anon = await E2EApiClient.create();
    try {
      await custA.registerCustomer({
        name: 'Order Owner A',
        email: 'ownera-f9@example.com',
        password: 'Password@123',
        phone: '9876543210',
      });
      await custA.post('/api/cart/items', { product_id: 4, quantity: 1 });
      const ordRes = await custA.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        customer_email: 'ownera-f9@example.com',
        customer_phone: '9876543210',
        payment_method: 'cod',
      });
      expect(ordRes.status()).toBe(201);
      const { order } = (await ordRes.json()) as { order: { order_number: string } };

      // Wrong contact on track & show
      const badTrack = await anon.get(
        `/api/orders/track?order_number=${order.order_number}&contact=wrong@example.com`
      );
      expect(badTrack.status()).toBe(403);

      const badPhoneTrack = await anon.get(
        `/api/orders/track?order_number=${order.order_number}&contact=9999999999`
      );
      expect(badPhoneTrack.status()).toBe(403);

      const badShow = await anon.get(`/api/orders/${order.order_number}?contact=wrong@example.com`);
      expect(badShow.status()).toBe(403);

      // Customer B cannot read Customer A's order
      await custB.registerCustomer({
        name: 'Order Intruder B',
        email: 'intruderb-f9@example.com',
        password: 'Password@123',
      });
      const intruderShow = await custB.get(`/api/orders/${order.order_number}`);
      expect(intruderShow.status()).toBe(403);
    } finally {
      await custA.dispose();
      await custB.dispose();
      await anon.dispose();
    }
  });

  test('F9-03 [API]: Cancelling order restores stock_qty/sales_count and reopening cancelled order fails with 422', async () => {
    const adminApi = await E2EApiClient.create();
    const guestApi = await E2EApiClient.create();
    try {
      // Order all 14 units of Product 4 -> flips to out_of_stock
      await guestApi.post('/api/cart/items', { product_id: 4, quantity: 14 });
      const ordRes = await guestApi.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        payment_method: 'cod',
      });
      expect(ordRes.status()).toBe(201);
      const { order } = (await ordRes.json()) as { order: { id: number } };

      await adminApi.loginAdmin();
      const cancelRes = await adminApi.put(`/api/admin/orders/${order.id}`, {
        order_status: 'cancelled',
        status_note: 'Customer requested cancellation',
      });
      expect(cancelRes.status()).toBe(200);

      // Product 4 stock restored to 14 & in_stock
      const pRes = await adminApi.get('/api/products/faceted-matte-bronze-ganesha-idol');
      const pData = (await pRes.json()) as {
        product: { stock_qty: number; stock_status: string };
      };
      expect(pData.product.stock_qty).toBe(14);
      expect(pData.product.stock_status).toBe('in_stock');

      // Reopening cancelled order must fail with 422
      const reopenRes = await adminApi.put(`/api/admin/orders/${order.id}`, {
        order_status: 'processing',
      });
      expect(reopenRes.status()).toBe(422);
      expect(((await reopenRes.json()) as { message: string }).message).toContain(
        'Cancelled orders cannot be reopened'
      );
    } finally {
      await adminApi.dispose();
      await guestApi.dispose();
    }
  });

  test('F9-04 [API]: Delivered order cannot be cancelled (422) and invalid status value rejected (422)', async () => {
    const adminApi = await E2EApiClient.create();
    const guestApi = await E2EApiClient.create();
    try {
      await guestApi.post('/api/cart/items', { product_id: 4, quantity: 1 });
      const ordRes = await guestApi.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        payment_method: 'cod',
      });
      const { order } = (await ordRes.json()) as { order: { id: number } };

      await adminApi.loginAdmin();
      const badStatus = await adminApi.put(`/api/admin/orders/${order.id}`, {
        order_status: 'teleported_to_mars',
      });
      expect(badStatus.status()).toBe(422);

      const deliverRes = await adminApi.put(`/api/admin/orders/${order.id}`, {
        order_status: 'delivered',
      });
      expect(deliverRes.status()).toBe(200);

      const cancelDelivered = await adminApi.put(`/api/admin/orders/${order.id}`, {
        order_status: 'cancelled',
      });
      expect(cancelDelivered.status()).toBe(422);
      expect(((await cancelDelivered.json()) as { message: string }).message).toContain(
        'Delivered orders cannot be cancelled'
      );
    } finally {
      await adminApi.dispose();
      await guestApi.dispose();
    }
  });

  test('F9-05 [UI]: /track-order empty submit stays blocked cleanly and cancelled order timeline displays notice', async ({
    page,
  }) => {
    const adminApi = await E2EApiClient.create();
    const guestApi = await E2EApiClient.create();
    let orderNumber = '';
    try {
      await guestApi.post('/api/cart/items', { product_id: 4, quantity: 1 });
      const ordRes = await guestApi.post('/api/checkout/place-order', {
        ...VALID_SHIPPING,
        payment_method: 'cod',
      });
      const ordData = (await ordRes.json()) as { order: { id: number; order_number: string } };
      orderNumber = ordData.order.order_number;

      await adminApi.loginAdmin();
      await adminApi.put(`/api/admin/orders/${ordData.order.id}`, {
        order_status: 'cancelled',
      });
    } finally {
      await adminApi.dispose();
      await guestApi.dispose();
    }

    const guard = attachConsoleGuard(page);

    await page.goto('/track-order', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Track' }).click();
    await expect(page.getByText('Production & Dispatch Log')).toHaveCount(0);

    await page.locator('input[placeholder="Order ID (e.g. AAK-20261129-ABCD)"]').fill(orderNumber);
    await page.locator('input[placeholder="Email or Mobile Number"]').fill(VALID_SHIPPING.customer_email);
    await page.getByRole('button', { name: 'Track' }).click();

    await expect(
      page.getByText('This order has been marked as Cancelled. Please contact Aakaaram Studio')
    ).toBeVisible();

    await page.goto(
      `/order-confirmation/${orderNumber}?contact=${encodeURIComponent(VALID_SHIPPING.customer_email)}`,
      { waitUntil: 'networkidle' }
    );
    await expect(page.locator('.no-print').getByRole('button', { name: /Print Invoice/i })).toBeVisible();

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Track Order & Cancelled Timeline UI');
  });
});

// ============================================================================
// F10 — Auth, Account, Addresses & Password Reset (6 tests)
// ============================================================================
test.describe('Tier 2 — F10: Auth, Account, Addresses & Password Reset (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F10-01 [API]: Duplicate email registration returns 409 and invalid registration inputs return 422', async () => {
    const api = await E2EApiClient.create();
    try {
      const badName = await api.registerCustomer({
        name: 'A',
        email: 'valid@example.com',
        password: 'Password@123',
      });
      expect(badName.status()).toBe(422);

      const badEmail = await api.registerCustomer({
        name: 'Valid Name',
        email: 'not-an-email',
        password: 'Password@123',
      });
      expect(badEmail.status()).toBe(422);

      const shortPwd = await api.registerCustomer({
        name: 'Valid Name',
        email: 'valid@example.com',
        password: '1234567', // 7 chars (< 8)
      });
      expect(shortPwd.status()).toBe(422);

      const first = await api.registerCustomer({
        name: 'Priya Patel',
        email: 'priya-dup@example.com',
        password: 'Password@123',
      });
      expect(first.status()).toBe(201);

      const dup = await api.registerCustomer({
        name: 'Priya Duplicate',
        email: 'PRIYA-DUP@example.com',
        password: 'Password@123',
      });
      expect(dup.status()).toBe(409);
      expect(((await dup.json()) as { message: string }).message).toContain('already exists');
    } finally {
      await api.dispose();
    }
  });

  test('F10-02 [API]: Invalid password returns 401 and deactivated customer login returns 403', async () => {
    const adminApi = await E2EApiClient.create();
    const custApi = await E2EApiClient.create();
    try {
      const reg = await custApi.registerCustomer({
        name: 'Deactivate Target',
        email: 'deactivate@example.com',
        password: 'Password@123',
      });
      const { user } = (await reg.json()) as { user: { id: number } };
      await custApi.logout();

      const badLogin = await custApi.login('deactivate@example.com', 'WrongPass@999');
      expect(badLogin.status()).toBe(401);

      await adminApi.loginAdmin();
      await adminApi.put(`/api/admin/customers/${user.id}`, { is_active: false });

      const disabledLogin = await custApi.login('deactivate@example.com', 'Password@123');
      expect(disabledLogin.status()).toBe(403);
      expect(((await disabledLogin.json()) as { message: string }).message).toContain('deactivated');
    } finally {
      await adminApi.dispose();
      await custApi.dispose();
    }
  });

  test('F10-03 [API]: Profile password change rejects wrong current_password (422), short new_password (422), and unauth (401)', async () => {
    const api = await E2EApiClient.create();
    try {
      expect((await api.put('/api/auth/profile', { name: 'Anon' })).status()).toBe(401);
      expect((await api.get('/api/account/addresses')).status()).toBe(401);
      expect((await api.get('/api/orders/my')).status()).toBe(401);
      expect((await api.get('/api/inquiries/my')).status()).toBe(401);

      await api.registerCustomer({
        name: 'Profile User',
        email: 'profile-f10@example.com',
        password: 'Password@123',
      });

      const wrongCur = await api.put('/api/auth/profile', {
        name: 'Profile User',
        current_password: 'WrongCurrent@1',
        new_password: 'NewPassword@123',
      });
      expect(wrongCur.status()).toBe(422);
      expect(((await wrongCur.json()) as { message: string }).message).toContain(
        'Current password is incorrect'
      );

      const shortNew = await api.put('/api/auth/profile', {
        name: 'Profile User',
        current_password: 'Password@123',
        new_password: 'short',
      });
      expect(shortNew.status()).toBe(422);
    } finally {
      await api.dispose();
    }
  });

  test('F10-04 [API]: Forgot/Reset password rejects malformed/expired/reused tokens (422) and enforces single-use', async () => {
    const api = await E2EApiClient.create();
    try {
      await api.registerCustomer({
        name: 'Reset User',
        email: 'reset-f10@example.com',
        password: 'OldPassword@123',
      });
      await api.logout();

      expect((await api.post('/api/auth/forgot-password', { email: 'bad-email' })).status()).toBe(422);
      expect(
        (await api.post('/api/auth/reset-password', { token: 'not-64-hex', password: 'NewPassword@123' })).status()
      ).toBe(422);
      expect(
        (await api.post('/api/auth/reset-password', { token: 'a'.repeat(64), password: 'NewPassword@123' })).status()
      ).toBe(422);

      const forgotRes = await api.post('/api/auth/forgot-password', {
        email: 'reset-f10@example.com',
      });
      expect(forgotRes.status()).toBe(200);
      const forgotData = (await forgotRes.json()) as { dev_reset_token?: string };
      expect(forgotData.dev_reset_token).toMatch(/^[a-f0-9]{64}$/);

      // Short password fails without consuming token
      const shortReset = await api.post('/api/auth/reset-password', {
        token: forgotData.dev_reset_token,
        password: 'short',
      });
      expect(shortReset.status()).toBe(422);

      // Valid reset succeeds
      const okReset = await api.post('/api/auth/reset-password', {
        token: forgotData.dev_reset_token,
        password: 'NewPassword@456',
      });
      expect(okReset.status()).toBe(200);

      // Replaying same token fails
      const replayReset = await api.post('/api/auth/reset-password', {
        token: forgotData.dev_reset_token,
        password: 'AnotherPassword@789',
      });
      expect(replayReset.status()).toBe(422);

      // New password logs in
      expect((await api.login('reset-f10@example.com', 'NewPassword@456')).status()).toBe(200);
    } finally {
      await api.dispose();
    }
  });

  test('F10-05 [API]: Cross-user address deletion is denied and missing address fields return 422', async () => {
    const userA = await E2EApiClient.create();
    const userB = await E2EApiClient.create();
    try {
      await userA.registerCustomer({
        name: 'Addr User A',
        email: 'addra@example.com',
        password: 'Password@123',
      });
      const badAddr = await userA.post('/api/account/addresses', { label: 'Home' });
      expect(badAddr.status()).toBe(422);

      const saveAddr = await userA.post('/api/account/addresses', {
        label: 'Studio',
        recipient_name: 'Addr User A',
        phone: '9876543210',
        address_line1: '10 Ivory Lane',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pin_code: '380015',
      });
      expect(saveAddr.status()).toBe(201);
      const { id: addrId } = (await saveAddr.json()) as { id: number };

      await userB.registerCustomer({
        name: 'Addr User B',
        email: 'addrb@example.com',
        password: 'Password@123',
      });
      const delByB = await userB.delete(`/api/account/addresses/${addrId}`);
      expect(delByB.status()).toBe(200);
      expect(((await delByB.json()) as { deleted: boolean }).deleted).toBe(false);

      // Still exists for User A
      const listA = await userA.get('/api/account/addresses');
      const listData = (await listA.json()) as { addresses: Array<{ id: number }> };
      expect(listData.addresses.some((a) => a.id === addrId)).toBe(true);
    } finally {
      await userA.dispose();
      await userB.dispose();
    }
  });

  test('F10-06 [UI]: /account Sign In & Register forms enforce password minLength=8 and required validation cleanly', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/account', { waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'Register', exact: true }).click();
    const pwdInput = page.locator('input[type="password"]');
    await expect(pwdInput).toHaveAttribute('minlength', '8');

    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page.locator('h1').first()).toContainText('Create Account');

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Account UI validation boundaries');
  });
});

// ============================================================================
// F11 — Content, Contact, FAQs, Policies & Newsletter (5 tests)
// ============================================================================
test.describe('Tier 2 — F11: Content, Contact, FAQs, Policies & Newsletter (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F11-01 [API]: POST /api/contact rejects short name/message and invalid email (422)', async () => {
    const api = await E2EApiClient.create();
    try {
      expect(
        (
          await api.post('/api/contact', {
            name: 'A',
            email: 'valid@example.com',
            message: 'Valid message body here.',
          })
        ).status()
      ).toBe(422);

      expect(
        (
          await api.post('/api/contact', {
            name: 'Aarav',
            email: 'invalid-email',
            message: 'Valid message body here.',
          })
        ).status()
      ).toBe(422);

      expect(
        (
          await api.post('/api/contact', {
            name: 'Aarav',
            email: 'valid@example.com',
            message: 'hi', // < 5 chars
          })
        ).status()
      ).toBe(422);
    } finally {
      await api.dispose();
    }
  });

  test('F11-02 [API]: POST /api/newsletter rejects invalid email (422) and handles duplicate email idempotently (201)', async () => {
    const api = await E2EApiClient.create();
    try {
      expect((await api.post('/api/newsletter', { email: '' })).status()).toBe(422);
      expect((await api.post('/api/newsletter', { email: 'not-an-email' })).status()).toBe(422);

      const first = await api.post('/api/newsletter', { email: 'repeat-sub@example.com' });
      expect(first.status()).toBe(201);

      const second = await api.post('/api/newsletter', { email: 'REPEAT-SUB@example.com' });
      expect(second.status()).toBe(201);
    } finally {
      await api.dispose();
    }
  });

  test('F11-03 [UI]: /faqs accordion toggles open/closed boundaries cleanly with zero console errors', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/faqs', { waitUntil: 'networkidle' });

    await expect(page.locator('h1').first()).toContainText('Frequently Asked Questions');
    const faqButtons = page.locator('main button, div.space-y-4 button');
    const count = await faqButtons.count();
    expect(count).toBeGreaterThanOrEqual(4);

    // Click through FAQ items to expand and collapse
    for (let i = 0; i < Math.min(count, 5); i++) {
      await faqButtons.nth(i).click();
    }

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('FAQs accordion toggle boundary');
  });

  test('F11-04 [UI]: All policy pages and /about render cleanly across desktop and mobile without overflow', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    const routes: Array<[string, RegExp]> = [
      ['/about', /Where Digital Geometry Meets Tactile Craft/i],
      ['/shipping-policy', /Shipping & Delivery Policy/i],
      ['/return-policy', /Return & Refund Policy/i],
      ['/privacy-policy', /Privacy Policy/i],
      ['/terms', /Terms & Conditions/i],
    ];

    for (const [route, headingRe] of routes) {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.locator('h1').first()).toContainText(headingRe);
      await assertNoBrokenImages(page);
      await assertNoHorizontalOverflow(page);
    }
    guard.assertClean('About & Policy pages');
  });

  test('F11-05 [UI]: /contact form required validation blocks empty submit cleanly without errors', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);
    await page.goto('/contact', { waitUntil: 'networkidle' });

    await expect(page.locator('h1').first()).toContainText('Contact Aakaaram Studio');
    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(page.getByText('Your message has been received')).toHaveCount(0);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Contact UI validation boundary');
  });
});

// ============================================================================
// F12 — Admin Dashboard & CMS CRUD (6 tests)
// ============================================================================
test.describe('Tier 2 — F12: Admin Dashboard & CMS CRUD (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    if (testInfo.title.includes('[API]')) {
      skipNonDesktopApi(testInfo);
    }
    resetDatabase();
  });

  test('F12-01 [API]: Unauthenticated (401) and non-admin customer (403) blocked from all /api/admin/* endpoints', async () => {
    const anonApi = await E2EApiClient.create();
    const custApi = await E2EApiClient.create();
    try {
      await custApi.registerCustomer({
        name: 'Regular Customer',
        email: 'cust-f12@example.com',
        password: 'Password@123',
      });

      const getEndpoints = [
        '/api/admin/overview',
        '/api/admin/products',
        '/api/admin/orders',
        '/api/admin/inquiries',
        '/api/admin/categories',
        '/api/admin/coupons',
        '/api/admin/customers',
        '/api/admin/banners',
        '/api/admin/settings',
        '/api/admin/subscribers',
      ];

      for (const ep of getEndpoints) {
        expect((await anonApi.get(ep)).status(), `Expected 401 on ${ep}`).toBe(401);
        expect((await custApi.get(ep)).status(), `Expected 403 on ${ep}`).toBe(403);
      }

      expect(
        (await custApi.put('/api/admin/settings', { general: { brand_name: 'Hacked' } })).status()
      ).toBe(403);
      expect((await custApi.delete('/api/admin/products/1')).status()).toBe(403);
    } finally {
      await anonApi.dispose();
      await custApi.dispose();
    }
  });

  test('F12-02 [API]: Duplicate SKU/slug on product, duplicate category slug, and duplicate coupon code return 409', async () => {
    const adminApi = await E2EApiClient.create();
    try {
      await adminApi.loginAdmin();

      // Duplicate SKU (AAK-KEY-001 exists)
      const dupSku = await adminApi.post('/api/admin/products', {
        name: 'Unique Name Here',
        sku: 'AAK-KEY-001',
        slug: 'unique-slug-e2e-1',
        category_id: 1,
        price_inr: 500,
        description: 'Duplicate SKU test.',
      });
      expect(dupSku.status()).toBe(409);

      // Duplicate slug
      const dupSlug = await adminApi.post('/api/admin/products', {
        name: 'Unique Name Here 2',
        sku: 'AAK-UNQ-999',
        slug: 'personalized-dual-tone-name-keychain',
        category_id: 1,
        price_inr: 500,
        description: 'Duplicate slug test.',
      });
      expect(dupSlug.status()).toBe(409);

      // Duplicate category slug
      const dupCat = await adminApi.post('/api/admin/categories', {
        name: 'Home Decor Clone',
        slug: 'home-decor',
      });
      expect(dupCat.status()).toBe(409);

      // Duplicate coupon code
      const dupCoupon = await adminApi.post('/api/admin/coupons', {
        code: 'WELCOME10',
        discount_type: 'percent',
        discount_value: 15,
      });
      expect(dupCoupon.status()).toBe(409);
    } finally {
      await adminApi.dispose();
    }
  });

  test('F12-03 [API]: Category delete with products fails (422) and unknown admin entity IDs return 404', async () => {
    const adminApi = await E2EApiClient.create();
    try {
      await adminApi.loginAdmin();

      const delUsedCat = await adminApi.delete('/api/admin/categories/1');
      expect(delUsedCat.status()).toBe(422);
      expect(((await delUsedCat.json()) as { message: string }).message).toContain('still contains products');

      expect((await adminApi.get('/api/admin/products/999999')).status()).toBe(404);
      expect(
        (
          await adminApi.put('/api/admin/products/999999', {
            name: 'Missing',
            sku: 'AAK-404',
            category_id: 1,
            price_inr: 100,
            description: 'Missing product',
          })
        ).status()
      ).toBe(404);
      expect((await adminApi.delete('/api/admin/categories/999999')).status()).toBe(404);
      expect((await adminApi.delete('/api/admin/banners/999999')).status()).toBe(404);
      expect((await adminApi.delete('/api/admin/subscribers/999999')).status()).toBe(404);
    } finally {
      await adminApi.dispose();
    }
  });

  test('F12-04 [API]: Inquiry update returns 404 on unknown ID and 422 on missing/<=0 quote or invalid status', async () => {
    const adminApi = await E2EApiClient.create();
    const guestApi = await E2EApiClient.create();
    try {
      await adminApi.loginAdmin();

      expect(
        (await adminApi.put('/api/admin/inquiries/999999', { status: 'reviewing' })).status()
      ).toBe(404);

      const subRes = await guestApi.post('/api/inquiries', {
        name: 'Quote Boundary User',
        phone: '9876543210',
        email: 'quotetest@example.com',
        description: 'Need a custom articulated lamp base in matte ivory.',
      });
      expect(subRes.status()).toBe(201);

      const listRes = await adminApi.get('/api/admin/inquiries');
      const { inquiries } = (await listRes.json()) as { inquiries: Array<{ id: number }> };
      const inqId = inquiries[0].id;

      // Invalid status
      expect(
        (await adminApi.put(`/api/admin/inquiries/${inqId}`, { status: 'bogus_status' })).status()
      ).toBe(422);

      // Quoted without amount or <= 0 amount
      expect(
        (await adminApi.put(`/api/admin/inquiries/${inqId}`, { status: 'quoted' })).status()
      ).toBe(422);
      expect(
        (
          await adminApi.put(`/api/admin/inquiries/${inqId}`, {
            status: 'quoted',
            quoted_amount_inr: 0,
          })
        ).status()
      ).toBe(422);
      expect(
        (
          await adminApi.put(`/api/admin/inquiries/${inqId}`, {
            status: 'reviewing',
            quoted_amount_inr: -100,
          })
        ).status()
      ).toBe(422);
    } finally {
      await adminApi.dispose();
      await guestApi.dispose();
    }
  });

  test('F12-05 [API]: Product enforces single primary image and contact-message update validates status/404', async () => {
    const adminApi = await E2EApiClient.create();
    try {
      await adminApi.loginAdmin();

      const createRes = await adminApi.post('/api/admin/products', {
        name: 'Multi Image Primary Test',
        sku: 'AAK-IMG-125',
        category_id: 1,
        price_inr: 999,
        description: 'Testing single is_primary image invariant.',
        images: [
          { image_url: '/assets/images/prod-temple.jpg', is_primary: true },
          { image_url: '/assets/images/prod-flexi.jpg', is_primary: true },
        ],
      });
      expect(createRes.status()).toBe(201);
      const { id } = (await createRes.json()) as { id: number };

      const getRes = await adminApi.get(`/api/admin/products/${id}`);
      const { product } = (await getRes.json()) as {
        product: { images: Array<{ is_primary: number | boolean }> };
      };
      const primaryCount = product.images.filter((im) => Boolean(im.is_primary)).length;
      expect(primaryCount).toBe(1);

      expect(
        (await adminApi.put('/api/admin/contact-messages/999999', { status: 'replied' })).status()
      ).toBe(404);
      expect(
        (await adminApi.put('/api/admin/contact-messages/1', { status: 'invalid_state' })).status()
      ).toBe(422);
    } finally {
      await adminApi.dispose();
    }
  });

  test('F12-06 [UI]: /admin portal gates non-admin customer behind Administrator Sign In cleanly', async ({
    page,
  }) => {
    const guard = attachConsoleGuard(page);

    await page.goto('/account', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Register', exact: true }).click();
    await page.locator('input[type="text"]').first().fill('Non Admin Customer');
    await page.locator('input[type="email"]').fill('nonadmin-ui@example.com');
    await page.locator('input[type="password"]').fill('Password@123');
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page.locator('h1').first()).toContainText('Hello, Non Admin Customer');

    await page.goto('/admin', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toContainText('Administrator Sign In');
    await expect(page.getByText('Overview')).toHaveCount(0);

    await assertNoBrokenImages(page);
    await assertNoHorizontalOverflow(page);
    guard.assertClean('Admin UI gate for non-admin customer');
  });
});

// ============================================================================
// F13 — Server Security & Private File Auth (6 tests)
// ============================================================================
test.describe('Tier 2 — F13: Server Security & Private File Auth (Boundary/Negative)', () => {
  test.beforeEach(async ({}, testInfo) => {
    skipNonDesktopApi(testInfo);
    resetDatabase();
  });

  test('F13-01 [API]: Private inquiries/ file denies unauth (401), other customer (403), bad token, and allows owner/admin', async () => {
    const fixtures = generateSampleFiles();
    const ownerApi = await E2EApiClient.create();
    const otherApi = await E2EApiClient.create();
    const anonApi = await E2EApiClient.create();
    const adminApi = await E2EApiClient.create();
    try {
      await ownerApi.registerCustomer({
        name: 'Inquiry Owner',
        email: 'inqowner-f13@example.com',
        password: 'Password@123',
      });

      const upRes = await ownerApi.uploadFile('/api/uploads/inquiry', fixtures.validStl, 'model/stl');
      expect(upRes.status()).toBe(201);
      const upData = (await upRes.json()) as {
        file: { stored_path: string; access_token: string };
      };
      const storedPath = upData.file.stored_path;

      await ownerApi.post('/api/inquiries', {
        name: 'Inquiry Owner',
        phone: '9876543210',
        email: 'inqowner-f13@example.com',
        description: 'Custom STL print for private auth test.',
        files: [{ stored_path: storedPath, original_name: 'valid-cube.stl' }],
      });

      // Unauthenticated without token -> 401
      expect((await anonApi.get(`/api/files?path=${encodeURIComponent(storedPath)}`)).status()).toBe(401);

      // Tampered token -> 401/403
      expect(
        (
          await anonApi.get(
            `/api/files?path=${encodeURIComponent(storedPath)}&token=tampered.signature`
          )
        ).status()
      ).toBe(403);

      // Other customer -> 403
      await otherApi.registerCustomer({
        name: 'Other Customer',
        email: 'other-f13@example.com',
        password: 'Password@123',
      });
      expect((await otherApi.get(`/api/files?path=${encodeURIComponent(storedPath)}`)).status()).toBe(403);

      // Owner & Admin -> 200
      expect((await ownerApi.get(`/api/files?path=${encodeURIComponent(storedPath)}`)).status()).toBe(200);
      await adminApi.loginAdmin();
      expect((await adminApi.get(`/api/files?path=${encodeURIComponent(storedPath)}`)).status()).toBe(200);
    } finally {
      await ownerApi.dispose();
      await otherApi.dispose();
      await anonApi.dispose();
      await adminApi.dispose();
    }
  });

  test('F13-02 [API]: Private customization/ file enforces guest cart_token / file token ownership and no-store cache', async () => {
    const fixtures = generateSampleFiles();
    const guestA = await E2EApiClient.create();
    const guestB = await E2EApiClient.create();
    const anon = await E2EApiClient.create();
    try {
      const upRes = await guestA.uploadFile('/api/uploads/customization', fixtures.validPng, 'image/png');
      expect(upRes.status()).toBe(201);
      const { file } = (await upRes.json()) as {
        file: { stored_path: string; original_name: string; access_token: string };
      };

      const addRes = await guestA.post('/api/cart/items', {
        product_id: 5,
        quantity: 1,
        customizations: {
          figure_count: '2-figures',
          figurine_palette: 'ivory-terracotta',
        },
        uploaded_files: {
          reference_photo: {
            stored_path: file.stored_path,
            original_name: file.original_name,
          },
        },
      });
      expect(addRes.status()).toBe(201);

      // Anon without token -> 401
      expect((await anon.get(`/api/files?path=${encodeURIComponent(file.stored_path)}`)).status()).toBe(401);

      // Guest B with different cart_token -> 403
      await guestB.getCart();
      expect((await guestB.get(`/api/files?path=${encodeURIComponent(file.stored_path)}`)).status()).toBe(403);

      // Guest A with owning cart_token -> 200 + private, no-store
      const okA = await guestA.get(`/api/files?path=${encodeURIComponent(file.stored_path)}`);
      expect(okA.status()).toBe(200);
      expect(okA.headers()['cache-control'] || '').toContain('no-store');

      // Signed access_token -> 200
      const okToken = await anon.get(
        `/api/files?path=${encodeURIComponent(file.stored_path)}&token=${encodeURIComponent(file.access_token)}`
      );
      expect(okToken.status()).toBe(200);
    } finally {
      await guestA.dispose();
      await guestB.dispose();
      await anon.dispose();
    }
  });

  test('F13-03 [API]: /api/files rejects traversal (404), invalid bucket (403), and sandboxes SVGs', async () => {
    const fixtures = generateSampleFiles();
    const api = await E2EApiClient.create();
    try {
      expect((await api.get('/api/files?path=../../config_outside_public/secrets.local.php')).status()).toBe(404);
      expect((await api.get('/api/files?path=inquiries\\test.png')).status()).toBe(404);
      expect((await api.get('/api/files?path=inquiries/test.png%00.jpg')).status()).toBe(404);
      expect((await api.get('/api/files?path=private/secret.png')).status()).toBe(403);

      // Valid SVG served with Content-Security-Policy: sandbox + X-Content-Type-Options: nosniff
      const svgUp = await api.uploadFile('/api/uploads/inquiry', fixtures.validSvg, 'image/svg+xml');
      expect(svgUp.status()).toBe(201);
      const { file } = (await svgUp.json()) as {
        file: { stored_path: string; access_token: string };
      };
      const svgRes = await api.get(
        `/api/files?path=${encodeURIComponent(file.stored_path)}&token=${encodeURIComponent(file.access_token)}`
      );
      expect(svgRes.status()).toBe(200);
      expect(svgRes.headers()['content-security-policy'] || '').toContain('sandbox');
      expect(svgRes.headers()['x-content-type-options'] || '').toBe('nosniff');
      expect(svgRes.headers()['content-disposition'] || '').toContain('attachment');
    } finally {
      await api.dispose();
    }
  });

  test('F13-04 [API]: Missing or mismatched X-CSRF-Token returns 419 on mutating routes while /auth/logout is exempt', async () => {
    const baseURL =
      process.env.E2E_BASE_URL || `http://127.0.0.1:${process.env.E2E_WEB_PORT || '14173'}`;
    const rawCtx = await playwrightRequest.newContext({ baseURL });
    try {
      // Bootstrap sets aakaaram_csrf cookie in rawCtx
      const bootRes = await rawCtx.get('/api/bootstrap');
      expect(bootRes.status()).toBe(200);

      // Missing X-CSRF-Token header -> 419
      const missingCsrf = await rawCtx.post('/api/contact', {
        data: {
          name: 'CSRF Probe',
          email: 'csrf@example.com',
          message: 'Should be rejected without CSRF header.',
        },
      });
      expect(missingCsrf.status()).toBe(419);

      // Mismatched X-CSRF-Token header -> 419
      const badCsrf = await rawCtx.post('/api/cart/items', {
        headers: { 'X-CSRF-Token': '0'.repeat(64) },
        data: { product_id: 4, quantity: 1 },
      });
      expect(badCsrf.status()).toBe(419);

      // /api/auth/logout bypasses CSRF check gracefully
      const logoutRes = await rawCtx.post('/api/auth/logout');
      expect(logoutRes.status()).toBe(200);
    } finally {
      await rawCtx.dispose();
    }
  });

  test('F13-05 [API]: Sliding-window rate limiter enforces 429 with Retry-After header on excessive requests', async () => {
    const api = await E2EApiClient.create();
    try {
      // auth_forgot_password limit is 5 hits per 300s
      for (let i = 1; i <= 5; i++) {
        const okRes = await api.post('/api/auth/forgot-password', {
          email: 'ratelimit-test@example.com',
        });
        expect(okRes.status(), `Hit #${i} should be allowed`).toBe(200);
      }

      const limited = await api.post('/api/auth/forgot-password', {
        email: 'ratelimit-test@example.com',
      });
      expect(limited.status()).toBe(429);
      expect(Number(limited.headers()['retry-after'] || '0')).toBeGreaterThan(0);
      expect(((await limited.json()) as { message: string }).message).toContain('Too many requests');
    } finally {
      await api.dispose();
    }
  });

  test('F13-06 [API]: Malformed JSON returns 400 and /api/bootstrap never leaks Razorpay secret keys', async () => {
    const adminApi = await E2EApiClient.create();
    try {
      await adminApi.loginAdmin();
      const sGet = await adminApi.get('/api/admin/settings');
      const sData = (await sGet.json()) as { settings: { payment: Record<string, unknown> } };
      await adminApi.put('/api/admin/settings', {
        payment: {
          ...sData.settings.payment,
          razorpay_enabled: true,
        },
      });

      const bootRes = await adminApi.get('/api/bootstrap');
      expect(bootRes.status()).toBe(200);
      const bootText = await bootRes.text();
      expect(bootText).not.toContain('rzp_test_secret_aakaaram_e2e');
      expect(bootText).not.toContain('rzp_webhook_secret_aakaaram_e2e');

      // Send raw malformed JSON string
      const csrf = await adminApi.getCsrfToken();
      const badJsonRes = await adminApi.context.post('/api/contact', {
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrf,
        },
        data: '{not-valid-json',
      });
      expect(badJsonRes.status()).toBe(400);
      expect(((await badJsonRes.json()) as { message: string }).message).toContain('Invalid JSON');
    } finally {
      await adminApi.dispose();
    }
  });
});
