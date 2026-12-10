import bcrypt from 'bcryptjs';
import { query } from './db.js';

const DEMO_USERS = [
  {
    name: 'Admin User',
    email: 'admin@example.com',
    password: 'Password123!',
    role: 'admin',
  },
  {
    name: 'Priya Sharma (Sales)',
    email: 'sales@example.com',
    password: 'Password123!',
    role: 'sales',
  },
  {
    name: 'Arjun Patel (Sales 2)',
    email: 'sales2@example.com',
    password: 'Password123!',
    role: 'sales',
  },
  {
    name: 'Midhun Customer',
    email: 'user@example.com',
    password: 'Password123!',
    role: 'user',
  },
];

const DEMO_PRODUCTS = [
  {
    name: 'Noise-Canceling Wireless Headphones',
    description:
      'Active noise cancellation with 40-hour battery life, multipoint Bluetooth 5.3, and plush memory-foam ear cushions.',
    price: 4999,
    category: 'Electronics',
    stock: 25,
    image_url:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
    sellerEmail: 'sales@example.com',
  },
  {
    name: 'Minimalist Mechanical Keyboard',
    description:
      'Hot-swappable 75% wireless mechanical keyboard with tactile switches, aluminum frame, and PBT keycaps.',
    price: 6499,
    category: 'Electronics',
    stock: 18,
    image_url:
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80',
    sellerEmail: 'sales@example.com',
  },
  {
    name: 'Smart Fitness Watch Pro',
    description:
      'AMOLED display, heart-rate & SpO2 monitoring, built-in GPS, and 10-day battery for daily training.',
    price: 3799,
    category: 'Wearables',
    stock: 30,
    image_url:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
    sellerEmail: 'sales@example.com',
  },
  {
    name: 'Everyday Urban Leather Backpack',
    description:
      'Water-resistant full-grain leather backpack with padded 16-inch laptop sleeve and hidden travel pocket.',
    price: 3299,
    category: 'Accessories',
    stock: 15,
    image_url:
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
    sellerEmail: 'sales2@example.com',
  },
  {
    name: 'Ergonomic Ceramic Pour-Over Set',
    description:
      'Handcrafted matte ceramic dripper and double-wall carafe engineered for balanced specialty coffee extraction.',
    price: 1899,
    category: 'Home & Living',
    stock: 40,
    image_url:
      'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80',
    sellerEmail: 'sales2@example.com',
  },
  {
    name: 'Polarized Classic Aviator Sunglasses',
    description:
      'Lightweight titanium frame with UV400 polarized lenses for glare-free driving and outdoor comfort.',
    price: 1499,
    category: 'Fashion',
    stock: 35,
    image_url:
      'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=800&q=80',
    sellerEmail: 'sales@example.com',
  },
  {
    name: 'Studio Desk LED Task Lamp',
    description:
      'Stepless dimming and warm-to-cool color temperature control with USB-C charging port built into the base.',
    price: 2299,
    category: 'Home & Living',
    stock: 22,
    image_url:
      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80',
    sellerEmail: 'sales2@example.com',
  },
  {
    name: 'Breathable Running Sneakers',
    description:
      'Engineered knit upper with responsive foam cushioning for daily road miles and all-day walking comfort.',
    price: 2999,
    category: 'Fashion',
    stock: 20,
    image_url:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80',
    sellerEmail: 'admin@example.com',
  },
];

export async function seedIfEmpty() {
  const { rows: existingUsers } = await query('SELECT COUNT(*) AS count FROM users');
  if (Number(existingUsers[0].count) > 0) {
    return;
  }

  const userIdByEmail = {};
  for (const u of DEMO_USERS) {
    const hash = await bcrypt.hash(u.password, 10);
    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
       RETURNING id, email`,
      [u.name, u.email, hash, u.role]
    );
    userIdByEmail[rows[0].email] = rows[0].id;
  }

  for (const p of DEMO_PRODUCTS) {
    const sellerId = userIdByEmail[p.sellerEmail] || userIdByEmail['admin@example.com'];
    await query(
      `INSERT INTO products (name, description, price, category, stock, image_url, seller_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [p.name, p.description, p.price, p.category, p.stock, p.image_url, sellerId]
    );
  }

  console.log('[Seed] Created demo users (admin/sales/user) and sample products');
}
