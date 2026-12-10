import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.NODE_ENV = 'test';
process.env.PGLITE_DATA_DIR = ':memory:';
process.env.JWT_SECRET = 'test_secret_key_for_lumos_ecommerce_12345';

const { initDb } = await import('../src/config/initDb.js');
const { seedIfEmpty } = await import('../src/config/seed.js');
const { closeDb } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');

const TEST_RAZORPAY_SECRET = 'test_rzp_secret_abc123';

describe('Lumos E-Commerce API & RBAC Integration Tests', () => {
  let server;
  let baseUrl;
  let adminToken;
  let sales1Token;
  let sales2Token;
  let userToken;
  let createdProductId;

  before(async () => {
    await initDb();
    await seedIfEmpty();

    const app = createApp();
    app.locals.uploadImageToCloudinary = async () => ({
      url: 'https://res.cloudinary.com/demo/image/upload/v1/lumos-test-product.png',
      publicId: 'lumos-ecommerce/products/test-img-1',
    });
    app.locals.razorpayKeyId = 'rzp_test_mock_key_id';
    app.locals.razorpayKeySecret = TEST_RAZORPAY_SECRET;
    app.locals.razorpayClient = {
      orders: {
        create: async ({ amount, currency, receipt }) => ({
          id: `order_test_${Date.now()}`,
          amount,
          currency,
          receipt,
        }),
      },
    };

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeDb();
  });

  async function api(path, { method = 'GET', token, body, isFormData = false } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body && !isFormData) headers['Content-Type'] = 'application/json';

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });

    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  it('GET /api/health returns ok', async () => {
    const { status, data } = await api('/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
  });

  it('registers a user, prevents admin escalation, and logs in all roles', async () => {
    const reg = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'Attempt Escalation',
        email: 'newbuyer@example.com',
        password: 'Password123!',
        role: 'admin',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, 'user');
    assert.equal(reg.data.user.password_hash, undefined);

    const dup = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'Duplicate',
        email: 'newbuyer@example.com',
        password: 'Password123!',
      },
    });
    assert.equal(dup.status, 409);

    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'Password123!' },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.token;

    const sales1Login = await api('/auth/login', {
      method: 'POST',
      body: { email: 'sales@example.com', password: 'Password123!' },
    });
    assert.equal(sales1Login.status, 200);
    sales1Token = sales1Login.data.token;

    const sales2Login = await api('/auth/login', {
      method: 'POST',
      body: { email: 'sales2@example.com', password: 'Password123!' },
    });
    assert.equal(sales2Login.status, 200);
    sales2Token = sales2Login.data.token;

    const userLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'user@example.com', password: 'Password123!' },
    });
    assert.equal(userLogin.status, 200);
    userToken = userLogin.data.token;

    const unauthMe = await api('/auth/me');
    assert.equal(unauthMe.status, 401);
  });

  it('enforces backend RBAC and ownership on product CRUD', async () => {
    const form = new FormData();
    form.append('name', 'Test Mechanical Mouse');
    form.append('description', 'Lightweight wireless gaming mouse');
    form.append('price', '2499');
    form.append('category', 'Electronics');
    form.append('stock', '5');
    form.append('image', new Blob([Buffer.from('fake-png')], { type: 'image/png' }), 'mouse.png');

    // Regular user forbidden
    const userCreate = await api('/products', {
      method: 'POST',
      token: userToken,
      body: form,
      isFormData: true,
    });
    assert.equal(userCreate.status, 403);

    // Sales 1 creates product
    const form2 = new FormData();
    form2.append('name', 'Test Mechanical Mouse');
    form2.append('description', 'Lightweight wireless gaming mouse');
    form2.append('price', '2499');
    form2.append('category', 'Electronics');
    form2.append('stock', '5');
    form2.append('image', new Blob([Buffer.from('fake-png')], { type: 'image/png' }), 'mouse.png');

    const sales1Create = await api('/products', {
      method: 'POST',
      token: sales1Token,
      body: form2,
      isFormData: true,
    });
    assert.equal(sales1Create.status, 201);
    createdProductId = sales1Create.data.product.id;
    assert.match(sales1Create.data.product.image_url, /^https:\/\/res\.cloudinary\.com/);

    // Sales 2 cannot edit or delete Sales 1's product
    const sales2Edit = await api(`/products/${createdProductId}`, {
      method: 'PUT',
      token: sales2Token,
      body: { price: 1999 },
    });
    assert.equal(sales2Edit.status, 403);

    const sales2Delete = await api(`/products/${createdProductId}`, {
      method: 'DELETE',
      token: sales2Token,
    });
    assert.equal(sales2Delete.status, 403);

    // Admin can edit any product
    const adminEdit = await api(`/products/${createdProductId}`, {
      method: 'PUT',
      token: adminToken,
      body: { price: 2299 },
    });
    assert.equal(adminEdit.status, 200);
    assert.equal(adminEdit.data.product.price, 2299);
  });

  it('supports search, category, and price filtering', async () => {
    const res = await api('/products?search=Mouse&category=Electronics&minPrice=2000&maxPrice=3000');
    assert.equal(res.status, 200);
    assert.equal(res.data.products.length, 1);
    assert.equal(res.data.products[0].id, createdProductId);
  });

  it('manages wishlist and cart with stock validation', async () => {
    const addWish = await api(`/wishlist/${createdProductId}`, {
      method: 'POST',
      token: userToken,
    });
    assert.equal(addWish.status, 201);

    const getWish = await api('/wishlist', { token: userToken });
    assert.equal(getWish.status, 200);
    assert.equal(getWish.data.items.length, 1);

    const overStock = await api('/cart', {
      method: 'POST',
      token: userToken,
      body: { productId: createdProductId, quantity: 99 },
    });
    assert.equal(overStock.status, 400);

    const addCart = await api('/cart', {
      method: 'POST',
      token: userToken,
      body: { productId: createdProductId, quantity: 2 },
    });
    assert.equal(addCart.status, 201);
    assert.equal(addCart.data.totalItems, 2);
    assert.equal(addCart.data.totalAmount, 4598);
  });

  it('verifies Razorpay payment signature before creating order and clearing cart', async () => {
    const rzpRes = await api('/orders/create-razorpay-order', {
      method: 'POST',
      token: userToken,
    });
    assert.equal(rzpRes.status, 200);
    assert.equal(rzpRes.data.amount, 459800);
    const rzpOrderId = rzpRes.data.orderId;

    const shippingAddress = {
      fullName: 'Midhun Customer',
      phone: '9876543210',
      street: '123 MG Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
    };

    // Fake signature must be rejected
    const badVerify = await api('/orders/verify-payment', {
      method: 'POST',
      token: userToken,
      body: {
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: 'pay_test_123',
        razorpay_signature: 'invalid_signature_value',
        shippingAddress,
      },
    });
    assert.equal(badVerify.status, 400);

    // Valid HMAC-SHA256 signature succeeds
    const paymentId = 'pay_test_valid_999';
    const validSignature = crypto
      .createHmac('sha256', TEST_RAZORPAY_SECRET)
      .update(`${rzpOrderId}|${paymentId}`)
      .digest('hex');

    const goodVerify = await api('/orders/verify-payment', {
      method: 'POST',
      token: userToken,
      body: {
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSignature,
        shippingAddress,
      },
    });
    assert.equal(goodVerify.status, 201);
    assert.equal(goodVerify.data.order.total_amount, 4598);
    assert.equal(goodVerify.data.order.items.length, 1);

    // Cart is cleared and stock decremented (5 -> 3)
    const cartAfter = await api('/cart', { token: userToken });
    assert.equal(cartAfter.data.totalItems, 0);

    const prodAfter = await api(`/products/${createdProductId}`);
    assert.equal(prodAfter.data.product.stock, 3);

    // Buyer sees order
    const myOrders = await api('/orders/my-orders', { token: userToken });
    assert.equal(myOrders.status, 200);
    assert.equal(myOrders.data.orders.length, 1);

    // Sales 1 sees seller order, regular user gets 403
    const userSellerOrders = await api('/orders/seller-orders', { token: userToken });
    assert.equal(userSellerOrders.status, 403);

    const sales1Orders = await api('/orders/seller-orders', { token: sales1Token });
    assert.equal(sales1Orders.status, 200);
    assert.equal(sales1Orders.data.orders.length, 1);
    assert.equal(sales1Orders.data.stats.totalSellerRevenue, 4598);
  });

  it('restricts admin endpoints and lets admin manage roles, orders, and stats', async () => {
    const salesStats = await api('/admin/stats', { token: sales1Token });
    assert.equal(salesStats.status, 403);

    const adminStats = await api('/admin/stats', { token: adminToken });
    assert.equal(adminStats.status, 200);
    assert.equal(adminStats.data.stats.totalOrders, 1);
    assert.equal(adminStats.data.stats.totalRevenue, 4598);

    const allOrders = await api('/admin/orders', { token: adminToken });
    assert.equal(allOrders.status, 200);
    const orderId = allOrders.data.orders[0].id;

    const statusUpdate = await api(`/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'shipped' },
    });
    assert.equal(statusUpdate.status, 200);
    assert.equal(statusUpdate.data.order.status, 'shipped');

    const usersRes = await api('/admin/users', { token: adminToken });
    assert.equal(usersRes.status, 200);
    const buyer = usersRes.data.users.find((u) => u.email === 'newbuyer@example.com');

    const roleUpdate = await api(`/admin/users/${buyer.id}/role`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'sales' },
    });
    assert.equal(roleUpdate.status, 200);
    assert.equal(roleUpdate.data.user.role, 'sales');
  });
});
