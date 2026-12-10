import { Router } from 'express';
import {
  listProducts,
  listCategories,
  listMyProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';

const router = Router();

router.get('/', listProducts);
router.get('/categories', listCategories);
router.get('/mine', authenticate, authorize('admin', 'sales'), listMyProducts);
router.get('/:id', getProduct);

router.post(
  '/',
  authenticate,
  authorize('admin', 'sales'),
  uploadImage.single('image'),
  createProduct
);
router.put(
  '/:id',
  authenticate,
  authorize('admin', 'sales'),
  uploadImage.single('image'),
  updateProduct
);
router.delete('/:id', authenticate, authorize('admin', 'sales'), deleteProduct);

export default router;
