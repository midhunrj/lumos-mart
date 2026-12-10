import { query } from '../config/db.js';

async function loadCart(userId) {
  const { rows } = await query(
    `SELECT c.id, c.quantity, c.product_id,
            p.name, p.price, p.category, p.stock, p.image_url, p.seller_id,
            u.name AS seller_name
     FROM cart_items c
     JOIN products p ON p.id = c.product_id
     JOIN users u ON u.id = p.seller_id
     WHERE c.user_id = $1
     ORDER BY c.created_at ASC, c.id ASC`,
    [userId]
  );

  const items = rows.map((r) => ({
    id: Number(r.id),
    product_id: Number(r.product_id),
    quantity: Number(r.quantity),
    product: {
      id: Number(r.product_id),
      name: r.name,
      price: Number(r.price),
      category: r.category,
      stock: Number(r.stock),
      image_url: r.image_url,
      seller_id: Number(r.seller_id),
      seller_name: r.seller_name,
    },
    subtotal: Number((Number(r.price) * Number(r.quantity)).toFixed(2)),
  }));

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = Number(
    items.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2)
  );

  return { items, totalItems, totalAmount };
}

export async function getCart(req, res, next) {
  try {
    const cart = await loadCart(req.user.id);
    res.json(cart);
  } catch (err) {
    next(err);
  }
}

export async function addToCart(req, res, next) {
  try {
    const productId = Number(req.body.productId);
    const quantity = req.body.quantity ? Number.parseInt(req.body.quantity, 10) : 1;

    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Valid productId is required' });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({ error: 'Quantity must be at least 1' });
    }

    const prodRes = await query('SELECT id, stock FROM products WHERE id = $1', [productId]);
    if (prodRes.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const product = prodRes.rows[0];
    const existingRes = await query(
      'SELECT id, quantity FROM cart_items WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );

    const newQuantity =
      existingRes.rows.length > 0 ? Number(existingRes.rows[0].quantity) + quantity : quantity;

    if (newQuantity > Number(product.stock)) {
      return res.status(400).json({
        error: `Only ${product.stock} unit(s) available in stock`,
      });
    }

    if (existingRes.rows.length > 0) {
      await query('UPDATE cart_items SET quantity = $1 WHERE id = $2', [
        newQuantity,
        existingRes.rows[0].id,
      ]);
    } else {
      await query(
        'INSERT INTO cart_items (user_id, product_id, quantity) VALUES ($1, $2, $3)',
        [req.user.id, productId, quantity]
      );
    }

    const cart = await loadCart(req.user.id);
    res.status(201).json(cart);
  } catch (err) {
    next(err);
  }
}

export async function updateCartItem(req, res, next) {
  try {
    const itemId = Number(req.params.itemId);
    const quantity = Number.parseInt(req.body.quantity, 10);

    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item ID' });
    }
    if (!Number.isInteger(quantity) || quantity < 0) {
      return res.status(400).json({ error: 'Valid quantity is required' });
    }

    const itemRes = await query(
      `SELECT c.id, c.product_id, p.stock
       FROM cart_items c
       JOIN products p ON p.id = c.product_id
       WHERE c.id = $1 AND c.user_id = $2`,
      [itemId, req.user.id]
    );

    if (itemRes.rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    if (quantity === 0) {
      await query('DELETE FROM cart_items WHERE id = $1 AND user_id = $2', [
        itemId,
        req.user.id,
      ]);
    } else {
      const stock = Number(itemRes.rows[0].stock);
      if (quantity > stock) {
        return res.status(400).json({
          error: `Only ${stock} unit(s) available in stock`,
        });
      }
      await query('UPDATE cart_items SET quantity = $1 WHERE id = $2 AND user_id = $3', [
        quantity,
        itemId,
        req.user.id,
      ]);
    }

    const cart = await loadCart(req.user.id);
    res.json(cart);
  } catch (err) {
    next(err);
  }
}

export async function removeCartItem(req, res, next) {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item ID' });
    }

    const result = await query(
      'DELETE FROM cart_items WHERE id = $1 AND user_id = $2 RETURNING id',
      [itemId, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    const cart = await loadCart(req.user.id);
    res.json(cart);
  } catch (err) {
    next(err);
  }
}

export async function clearCart(req, res, next) {
  try {
    await query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    res.json({ items: [], totalItems: 0, totalAmount: 0 });
  } catch (err) {
    next(err);
  }
}
