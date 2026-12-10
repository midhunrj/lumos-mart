import { query } from '../config/db.js';
import { uploadBufferToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js';

function formatProduct(row) {
  return {
    id: Number(row.id),
    name: row.name,
    description: row.description,
    price: Number(row.price),
    category: row.category,
    stock: Number(row.stock),
    image_url: row.image_url,
    image_public_id: row.image_public_id || null,
    seller_id: Number(row.seller_id),
    seller_name: row.seller_name || undefined,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listProducts(req, res, next) {
  try {
    const {
      search = '',
      category = '',
      minPrice = '',
      maxPrice = '',
      sort = 'newest',
      page = '1',
      limit = '24',
    } = req.query;

    const conditions = [];
    const params = [];

    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`);
    }

    if (category.trim() && category !== 'All') {
      params.push(category.trim());
      conditions.push(`LOWER(p.category) = LOWER($${params.length})`);
    }

    if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      params.push(Number(minPrice));
      conditions.push(`p.price >= $${params.length}`);
    }

    if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      params.push(Number(maxPrice));
      conditions.push(`p.price <= $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'p.created_at DESC, p.id DESC';
    if (sort === 'price_asc') orderBy = 'p.price ASC, p.id DESC';
    else if (sort === 'price_desc') orderBy = 'p.price DESC, p.id DESC';

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 24));
    const offset = (pageNum - 1) * limitNum;

    const countResult = await query(
      `SELECT COUNT(*) AS total FROM products p ${whereClause}`,
      params
    );
    const total = Number(countResult.rows[0].total);

    const listParams = [...params, limitNum, offset];
    const { rows } = await query(
      `SELECT p.*, u.name AS seller_name
       FROM products p
       JOIN users u ON u.id = p.seller_id
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({
      products: rows.map(formatProduct),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listCategories(_req, res, next) {
  try {
    const { rows } = await query(
      'SELECT DISTINCT category FROM products ORDER BY category ASC'
    );
    res.json({ categories: rows.map((r) => r.category) });
  } catch (err) {
    next(err);
  }
}

export async function listMyProducts(req, res, next) {
  try {
    const isAdmin = req.user.role === 'admin';
    const sql = isAdmin
      ? `SELECT p.*, u.name AS seller_name
         FROM products p
         JOIN users u ON u.id = p.seller_id
         ORDER BY p.created_at DESC, p.id DESC`
      : `SELECT p.*, u.name AS seller_name
         FROM products p
         JOIN users u ON u.id = p.seller_id
         WHERE p.seller_id = $1
         ORDER BY p.created_at DESC, p.id DESC`;

    const { rows } = await query(sql, isAdmin ? [] : [req.user.id]);
    res.json({ products: rows.map(formatProduct) });
  } catch (err) {
    next(err);
  }
}

export async function getProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID' });
    }

    const { rows } = await query(
      `SELECT p.*, u.name AS seller_name
       FROM products p
       JOIN users u ON u.id = p.seller_id
       WHERE p.id = $1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ product: formatProduct(rows[0]) });
  } catch (err) {
    next(err);
  }
}

export async function createProduct(req, res, next) {
  try {
    const { name, description, price, category, stock } = req.body;

    if (!name?.trim() || !description?.trim() || !category?.trim()) {
      return res.status(400).json({
        error: 'Name, description, and category are required',
      });
    }

    const parsedPrice = Number(price);
    const parsedStock = stock !== undefined && stock !== '' ? Number.parseInt(stock, 10) : 0;

    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({ error: 'Price must be a valid non-negative number' });
    }
    if (Number.isNaN(parsedStock) || parsedStock < 0) {
      return res.status(400).json({ error: 'Stock must be a valid non-negative integer' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Product image file is required' });
    }

    const uploader = req.app.locals.uploadImageToCloudinary || uploadBufferToCloudinary;
    const uploaded = await uploader(req.file.buffer);

    const { rows } = await query(
      `INSERT INTO products (name, description, price, category, stock, image_url, image_public_id, seller_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        name.trim(),
        description.trim(),
        parsedPrice,
        category.trim(),
        parsedStock,
        uploaded.url,
        uploaded.publicId || null,
        req.user.id,
      ]
    );

    const product = formatProduct({ ...rows[0], seller_name: req.user.name });
    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
}

export async function updateProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID' });
    }

    const existingRes = await query('SELECT * FROM products WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const existing = existingRes.rows[0];
    if (req.user.role !== 'admin' && Number(existing.seller_id) !== Number(req.user.id)) {
      return res.status(403).json({
        error: 'Forbidden: you can only modify your own products',
      });
    }

    const { name, description, price, category, stock } = req.body;
    const nextName = name !== undefined ? name.trim() : existing.name;
    const nextDesc = description !== undefined ? description.trim() : existing.description;
    const nextCategory = category !== undefined ? category.trim() : existing.category;
    const nextPrice = price !== undefined ? Number(price) : Number(existing.price);
    const nextStock =
      stock !== undefined ? Number.parseInt(stock, 10) : Number(existing.stock);

    if (!nextName || !nextDesc || !nextCategory) {
      return res.status(400).json({ error: 'Name, description, and category cannot be empty' });
    }
    if (Number.isNaN(nextPrice) || nextPrice < 0) {
      return res.status(400).json({ error: 'Price must be a valid non-negative number' });
    }
    if (Number.isNaN(nextStock) || nextStock < 0) {
      return res.status(400).json({ error: 'Stock must be a valid non-negative integer' });
    }

    let nextImageUrl = existing.image_url;
    let nextPublicId = existing.image_public_id;

    if (req.file) {
      const uploader = req.app.locals.uploadImageToCloudinary || uploadBufferToCloudinary;
      const uploaded = await uploader(req.file.buffer);
      nextImageUrl = uploaded.url;
      nextPublicId = uploaded.publicId || null;
      if (existing.image_public_id) {
        await deleteFromCloudinary(existing.image_public_id);
      }
    }

    const { rows } = await query(
      `UPDATE products
       SET name = $1,
           description = $2,
           price = $3,
           category = $4,
           stock = $5,
           image_url = $6,
           image_public_id = $7,
           updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [
        nextName,
        nextDesc,
        nextPrice,
        nextCategory,
        nextStock,
        nextImageUrl,
        nextPublicId,
        id,
      ]
    );

    const sellerRes = await query('SELECT name FROM users WHERE id = $1', [rows[0].seller_id]);
    const product = formatProduct({
      ...rows[0],
      seller_name: sellerRes.rows[0]?.name,
    });
    res.json({ product });
  } catch (err) {
    next(err);
  }
}

export async function deleteProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID' });
    }

    const existingRes = await query('SELECT * FROM products WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const existing = existingRes.rows[0];
    if (req.user.role !== 'admin' && Number(existing.seller_id) !== Number(req.user.id)) {
      return res.status(403).json({
        error: 'Forbidden: you can only delete your own products',
      });
    }

    await query('DELETE FROM products WHERE id = $1', [id]);
    if (existing.image_public_id) {
      await deleteFromCloudinary(existing.image_public_id);
    }

    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    next(err);
  }
}
