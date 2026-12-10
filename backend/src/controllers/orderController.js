import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';
import { query, withTransaction } from '../config/db.js';

export function isRazorpayConfigured() {
  return Boolean(
    env.razorpay.keyId &&
      env.razorpay.keySecret &&
      !env.razorpay.keyId.includes('your_key_id')
  );
}

function getRazorpayInstance(app) {
  if (app?.locals?.razorpayClient) {
    return app.locals.razorpayClient;
  }
  if (!isRazorpayConfigured()) {
    const err = new Error(
      'Razorpay test credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
    );
    err.statusCode = 503;
    throw err;
  }
  return new Razorpay({
    key_id: env.razorpay.keyId,
    key_secret: env.razorpay.keySecret,
  });
}

export function verifySignature(orderId, paymentId, signature, secret) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function createRazorpayOrder(req, res, next) {
  try {
    const { rows: cartRows } = await query(
      `SELECT c.product_id, c.quantity, p.name, p.price, p.stock
       FROM cart_items c
       JOIN products p ON p.id = c.product_id
       WHERE c.user_id = $1`,
      [req.user.id]
    );

    if (cartRows.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty' });
    }

    let totalAmount = 0;
    for (const item of cartRows) {
      if (Number(item.quantity) > Number(item.stock)) {
        return res.status(400).json({
          error: `Insufficient stock for "${item.name}". Available: ${item.stock}`,
        });
      }
      totalAmount += Number(item.price) * Number(item.quantity);
    }

    totalAmount = Number(totalAmount.toFixed(2));
    const amountInPaise = Math.round(totalAmount * 100);
    if (amountInPaise <= 0) {
      return res.status(400).json({ error: 'Order total must be greater than zero' });
    }

    const razorpay = getRazorpayInstance(req.app);
    const rzpOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: `lumos_${req.user.id}_${Date.now()}`,
      notes: {
        userId: String(req.user.id),
      },
    });

    res.json({
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      totalAmount,
      keyId: req.app?.locals?.razorpayKeyId || env.razorpay.keyId,
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyPaymentAndCreateOrder(req, res, next) {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      shippingAddress,
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        error: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required',
      });
    }

    if (
      !shippingAddress ||
      !shippingAddress.fullName?.trim() ||
      !shippingAddress.phone?.trim() ||
      !shippingAddress.street?.trim() ||
      !shippingAddress.city?.trim() ||
      !shippingAddress.pincode?.trim()
    ) {
      return res.status(400).json({
        error: 'Complete shipping address (fullName, phone, street, city, pincode) is required',
      });
    }

    const secret = req.app?.locals?.razorpayKeySecret || env.razorpay.keySecret;
    if (!secret) {
      return res.status(503).json({ error: 'Razorpay key secret is not configured' });
    }

    const isSignatureValid = verifySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      secret
    );

    if (!isSignatureValid) {
      return res.status(400).json({ error: 'Payment signature verification failed' });
    }

    // Idempotency check in case of duplicate callback
    const existingOrder = await query(
      'SELECT * FROM orders WHERE razorpay_order_id = $1',
      [razorpay_order_id]
    );
    if (existingOrder.rows.length > 0) {
      const itemsRes = await query('SELECT * FROM order_items WHERE order_id = $1', [
        existingOrder.rows[0].id,
      ]);
      return res.json({
        order: formatOrder(existingOrder.rows[0], itemsRes.rows),
      });
    }

    const createdOrder = await withTransaction(async (tx) => {
      const { rows: cartRows } = await tx.query(
        `SELECT c.product_id, c.quantity,
                p.name, p.price, p.stock, p.image_url, p.seller_id
         FROM cart_items c
         JOIN products p ON p.id = c.product_id
         WHERE c.user_id = $1`,
        [req.user.id]
      );

      if (cartRows.length === 0) {
        const err = new Error('Cart is empty');
        err.statusCode = 400;
        throw err;
      }

      let totalAmount = 0;
      for (const item of cartRows) {
        if (Number(item.quantity) > Number(item.stock)) {
          const err = new Error(
            `Insufficient stock for "${item.name}". Available: ${item.stock}`
          );
          err.statusCode = 400;
          throw err;
        }
        totalAmount += Number(item.price) * Number(item.quantity);
      }
      totalAmount = Number(totalAmount.toFixed(2));

      const orderRes = await tx.query(
        `INSERT INTO orders (
           user_id, total_amount, status, shipping_address,
           razorpay_order_id, razorpay_payment_id, razorpay_signature
         )
         VALUES ($1, $2, 'paid', $3, $4, $5, $6)
         RETURNING *`,
        [
          req.user.id,
          totalAmount,
          JSON.stringify({
            fullName: shippingAddress.fullName.trim(),
            phone: shippingAddress.phone.trim(),
            street: shippingAddress.street.trim(),
            city: shippingAddress.city.trim(),
            state: (shippingAddress.state || '').trim(),
            pincode: shippingAddress.pincode.trim(),
          }),
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
        ]
      );
      const order = orderRes.rows[0];

      const insertedItems = [];
      for (const item of cartRows) {
        const stockUpdate = await tx.query(
          `UPDATE products
           SET stock = stock - $1, updated_at = NOW()
           WHERE id = $2 AND stock >= $1
           RETURNING id`,
          [Number(item.quantity), Number(item.product_id)]
        );
        if (stockUpdate.rows.length === 0) {
          const err = new Error(`Stock changed for "${item.name}". Please review cart.`);
          err.statusCode = 400;
          throw err;
        }

        const itemRes = await tx.query(
          `INSERT INTO order_items (
             order_id, product_id, seller_id, product_name, product_image, quantity, unit_price
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [
            order.id,
            item.product_id,
            item.seller_id,
            item.name,
            item.image_url,
            Number(item.quantity),
            Number(item.price),
          ]
        );
        insertedItems.push(itemRes.rows[0]);
      }

      await tx.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);

      return formatOrder(order, insertedItems);
    });

    res.status(201).json({ order: createdOrder });
  } catch (err) {
    next(err);
  }
}

export function formatOrder(orderRow, itemRows = []) {
  return {
    id: Number(orderRow.id),
    user_id: Number(orderRow.user_id),
    user_name: orderRow.user_name || undefined,
    user_email: orderRow.user_email || undefined,
    total_amount: Number(orderRow.total_amount),
    status: orderRow.status,
    shipping_address:
      typeof orderRow.shipping_address === 'string'
        ? JSON.parse(orderRow.shipping_address)
        : orderRow.shipping_address,
    razorpay_order_id: orderRow.razorpay_order_id,
    razorpay_payment_id: orderRow.razorpay_payment_id,
    created_at: orderRow.created_at,
    items: itemRows.map((i) => ({
      id: Number(i.id),
      product_id: i.product_id ? Number(i.product_id) : null,
      seller_id: Number(i.seller_id),
      product_name: i.product_name,
      product_image: i.product_image,
      quantity: Number(i.quantity),
      unit_price: Number(i.unit_price),
      subtotal: Number((Number(i.unit_price) * Number(i.quantity)).toFixed(2)),
    })),
  };
}

export async function getMyOrders(req, res, next) {
  try {
    const { rows: orders } = await query(
      `SELECT * FROM orders
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC`,
      [req.user.id]
    );

    if (orders.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = orders.map((o) => Number(o.id));
    const { rows: items } = await query(
      'SELECT * FROM order_items WHERE order_id = ANY($1::int[]) ORDER BY id ASC',
      [orderIds]
    );

    const itemsByOrder = new Map();
    for (const item of items) {
      const oid = Number(item.order_id);
      if (!itemsByOrder.has(oid)) itemsByOrder.set(oid, []);
      itemsByOrder.get(oid).push(item);
    }

    res.json({
      orders: orders.map((o) => formatOrder(o, itemsByOrder.get(Number(o.id)) || [])),
    });
  } catch (err) {
    next(err);
  }
}

export async function getSellerOrders(req, res, next) {
  try {
    const { rows: sellerItems } = await query(
      `SELECT oi.*, o.user_id AS buyer_id, o.status AS order_status,
              o.shipping_address, o.created_at AS order_created_at,
              o.razorpay_order_id, o.razorpay_payment_id, o.total_amount AS order_total,
              u.name AS buyer_name, u.email AS buyer_email
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN users u ON u.id = o.user_id
       WHERE oi.seller_id = $1
       ORDER BY o.created_at DESC, oi.id ASC`,
      [req.user.id]
    );

    const orderMap = new Map();
    let totalSellerRevenue = 0;
    let totalUnitsSold = 0;

    for (const row of sellerItems) {
      const orderId = Number(row.order_id);
      const lineTotal = Number(row.unit_price) * Number(row.quantity);
      if (row.order_status !== 'cancelled') {
        totalSellerRevenue += lineTotal;
        totalUnitsSold += Number(row.quantity);
      }

      if (!orderMap.has(orderId)) {
        orderMap.set(orderId, {
          id: orderId,
          buyer_name: row.buyer_name,
          buyer_email: row.buyer_email,
          status: row.order_status,
          shipping_address:
            typeof row.shipping_address === 'string'
              ? JSON.parse(row.shipping_address)
              : row.shipping_address,
          razorpay_order_id: row.razorpay_order_id,
          razorpay_payment_id: row.razorpay_payment_id,
          created_at: row.order_created_at,
          seller_subtotal: 0,
          items: [],
        });
      }

      const entry = orderMap.get(orderId);
      entry.seller_subtotal = Number((entry.seller_subtotal + lineTotal).toFixed(2));
      entry.items.push({
        id: Number(row.id),
        product_id: row.product_id ? Number(row.product_id) : null,
        product_name: row.product_name,
        product_image: row.product_image,
        quantity: Number(row.quantity),
        unit_price: Number(row.unit_price),
        subtotal: Number(lineTotal.toFixed(2)),
      });
    }

    const orders = Array.from(orderMap.values());
    res.json({
      orders,
      stats: {
        totalSellerRevenue: Number(totalSellerRevenue.toFixed(2)),
        totalOrdersCount: orders.length,
        totalUnitsSold,
      },
    });
  } catch (err) {
    next(err);
  }
}
