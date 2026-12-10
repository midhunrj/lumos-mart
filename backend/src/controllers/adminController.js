import { query } from '../config/db.js';
import { formatOrder } from './orderController.js';

const VALID_ROLES = new Set(['admin', 'sales', 'user']);
const VALID_ORDER_STATUSES = new Set([
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
]);

export async function getDashboardStats(_req, res, next) {
  try {
    const [revenueRes, orderCountRes, userCountRes, productCountRes, statusRes, recentRes] =
      await Promise.all([
        query(
          "SELECT COALESCE(SUM(total_amount), 0) AS total_revenue FROM orders WHERE status != 'cancelled'"
        ),
        query('SELECT COUNT(*) AS total_orders FROM orders'),
        query('SELECT COUNT(*) AS total_users FROM users'),
        query('SELECT COUNT(*) AS total_products FROM products'),
        query('SELECT status, COUNT(*) AS count FROM orders GROUP BY status'),
        query(
          `SELECT o.*, u.name AS user_name, u.email AS user_email
           FROM orders o
           JOIN users u ON u.id = o.user_id
           ORDER BY o.created_at DESC, o.id DESC
           LIMIT 5`
        ),
      ]);

    const ordersByStatus = {};
    for (const row of statusRes.rows) {
      ordersByStatus[row.status] = Number(row.count);
    }

    res.json({
      stats: {
        totalRevenue: Number(revenueRes.rows[0].total_revenue),
        totalOrders: Number(orderCountRes.rows[0].total_orders),
        totalUsers: Number(userCountRes.rows[0].total_users),
        totalProducts: Number(productCountRes.rows[0].total_products),
        ordersByStatus,
      },
      recentOrders: recentRes.rows.map((o) => formatOrder(o, [])),
    });
  } catch (err) {
    next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const { rows } = await query(
      'SELECT id, name, email, role, created_at FROM users ORDER BY id ASC'
    );
    res.json({
      users: rows.map((u) => ({
        ...u,
        id: Number(u.id),
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const targetId = Number(req.params.id);
    const { role } = req.body;

    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }
    if (!VALID_ROLES.has(role)) {
      return res.status(400).json({ error: 'Role must be admin, sales, or user' });
    }
    if (targetId === Number(req.user.id) && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot demote your own admin account' });
    }

    const { rows } = await query(
      `UPDATE users SET role = $1
       WHERE id = $2
       RETURNING id, name, email, role, created_at`,
      [role, targetId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user: { ...rows[0], id: Number(rows[0].id) } });
  } catch (err) {
    next(err);
  }
}

export async function listAllOrders(_req, res, next) {
  try {
    const { rows: orders } = await query(
      `SELECT o.*, u.name AS user_name, u.email AS user_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC, o.id DESC`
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

export async function updateOrderStatus(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }
    if (!VALID_ORDER_STATUSES.has(status)) {
      return res.status(400).json({
        error: 'Status must be pending, paid, processing, shipped, delivered, or cancelled',
      });
    }

    const { rows } = await query(
      'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
      [status, orderId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const itemsRes = await query('SELECT * FROM order_items WHERE order_id = $1', [orderId]);
    res.json({ order: formatOrder(rows[0], itemsRes.rows) });
  } catch (err) {
    next(err);
  }
}
