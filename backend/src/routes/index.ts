import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { isDbConnected } from '../config/database.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { openApiSpec } from '../config/swagger.js';
import authRoutes from './authRoutes.js';
import productRoutes from './productRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import collectionRoutes from './collectionRoutes.js';
import publicRoutes from './publicRoutes.js';
import inventoryRoutes from './inventoryRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';
import operationsRoutes from './operationsRoutes.js';
import engagementRoutes from './engagementRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      service: 'CatalogX API',
      status: 'ok',
      database: isDbConnected() ? 'connected' : 'disconnected',
      mediaStorage: isCloudinaryConfigured() ? 'cloudinary' : 'url_fallback',
      timestamp: new Date().toISOString(),
    },
  });
});

router.get('/docs.json', (_req, res) => {
  res.json(openApiSpec);
});

router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
router.use('/auth', authRoutes);
router.use('/public', publicRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/collections', collectionRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/', operationsRoutes);
router.use('/', engagementRoutes);

export default router;
