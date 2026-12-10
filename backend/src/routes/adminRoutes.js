import { Router } from 'express';
import {
  getDashboardStats,
  listUsers,
  updateUserRole,
  listAllOrders,
  updateOrderStatus,
} from '../controllers/adminController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/stats', getDashboardStats);
router.get('/users', listUsers);
router.patch('/users/:id/role', updateUserRole);
router.get('/orders', listAllOrders);
router.patch('/orders/:id/status', updateOrderStatus);

export default router;
