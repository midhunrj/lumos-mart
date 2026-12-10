import { query } from '../config/db.js';

export async function getWishlist(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT w.id AS wishlist_id, w.created_at AS saved_at,
              p.id, p.name, p.description, p.price, p.category, p.stock, p.image_url, p.seller_id,
              u.name AS seller_name
       FROM wishlist_items w
       JOIN products p ON p.id = w.product_id
       JOIN users u ON u.id = p.seller_id
       WHERE w.user_id = $1
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );

    const items = rows.map((r) => ({
      wishlist_id: Number(r.wishlist_id),
      saved_at: r.saved_at,
      product: {
        id: Number(r.id),
        name: r.name,
        description: r.description,
        price: Number(r.price),
        category: r.category,
        stock: Number(r.stock),
        image_url: r.image_url,
        seller_id: Number(r.seller_id),
        seller_name: r.seller_name,
      },
    }));

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function addToWishlist(req, res, next) {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID' });
    }

    const prod = await query('SELECT id FROM products WHERE id = $1', [productId]);
    if (prod.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    await query(
      `INSERT INTO wishlist_items (user_id, product_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, product_id) DO NOTHING`,
      [req.user.id, productId]
    );

    res.status(201).json({ message: 'Added to wishlist', productId });
  } catch (err) {
    next(err);
  }
}

export async function removeFromWishlist(req, res, next) {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID' });
    }

    await query(
      'DELETE FROM wishlist_items WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );

    res.json({ message: 'Removed from wishlist', productId });
  } catch (err) {
    next(err);
  }
}
