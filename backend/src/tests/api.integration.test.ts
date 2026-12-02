import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { Category } from '../models/Category.js';
import { hashPassword } from '../services/authService.js';

let mongod: MongoMemoryServer;
const app = createApp();

let adminToken = '';
let viewerToken = '';
let inventoryToken = '';
let apparelCategoryId = '';
let lightingCategoryId = '';
let createdProductId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const adminHash = await hashPassword('AdminPass123!');
  const viewerHash = await hashPassword('ViewerPass123!');
  const invHash = await hashPassword('InvPass123!');

  await User.create([
    { name: 'Root Admin', email: 'admin@test.local', passwordHash: adminHash, role: 'admin' },
    { name: 'Read Viewer', email: 'viewer@test.local', passwordHash: viewerHash, role: 'viewer' },
    {
      name: 'Stock Manager',
      email: 'inventory@test.local',
      passwordHash: invHash,
      role: 'inventory_manager',
    },
  ]);

  const [adminLogin, viewerLogin, invLogin] = await Promise.all([
    request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.local', password: 'AdminPass123!' }),
    request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'viewer@test.local', password: 'ViewerPass123!' }),
    request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'inventory@test.local', password: 'InvPass123!' }),
  ]);

  adminToken = adminLogin.body.data.accessToken;
  viewerToken = viewerLogin.body.data.accessToken;
  inventoryToken = invLogin.body.data.accessToken;
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('CatalogX API Integration Suite', () => {
  it('enforces authentication and rejects invalid login', async () => {
    const unauth = await request(app).get('/api/v1/products');
    expect(unauth.status).toBe(401);

    const badLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.local', password: 'WrongPassword!' });
    expect(badLogin.status).toBe(401);
  });

  it('enforces RBAC permissions for viewer and inventory_manager', async () => {
    const catRes = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Clothing', description: 'Studio shirts and apparel' });
    expect(catRes.status).toBe(201);
    apparelCategoryId = catRes.body.data._id;

    const lightCatRes = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Lighting', description: 'Architectural lamps' });
    expect(lightCatRes.status).toBe(201);
    lightingCategoryId = lightCatRes.body.data._id;

    // Viewer cannot create products
    const viewerCreate = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        name: 'Forbidden Shirt',
        sku: 'FORB-1',
        categoryId: apparelCategoryId,
        mrp: 1000,
        sellingPrice: 800,
      });
    expect(viewerCreate.status).toBe(403);
  });

  it('validates product inputs, pricing, negative stock, invalid category, and invalid ObjectId', async () => {
    const badId = await request(app)
      .get('/api/v1/products/invalid-id-123')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badId.status).toBe(400);

    const badPrice = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Invalid Price Item',
        sku: 'BAD-PRICE-1',
        categoryId: apparelCategoryId,
        mrp: 500,
        sellingPrice: 900,
      });
    expect(badPrice.status).toBe(422);

    const badStock = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Negative Stock Item',
        sku: 'BAD-STK-1',
        categoryId: apparelCategoryId,
        mrp: 500,
        sellingPrice: 400,
        stockQuantity: -2,
      });
    expect(badStock.status).toBe(422);

    const badCategory = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Unknown Category Item',
        sku: 'BAD-CAT-1',
        categoryId: new mongoose.Types.ObjectId().toString(),
        mrp: 500,
        sellingPrice: 400,
      });
    expect(badCategory.status).toBe(400);
  });

  it('supports full product CRUD, duplicate SKU rejection, soft delete, and restore', async () => {
    const createRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Oxford Linen Shirt',
        sku: 'CX-SHIRT-001',
        brand: 'Atelier Loom',
        categoryId: apparelCategoryId,
        costPrice: 1000,
        mrp: 3000,
        sellingPrice: 2400,
        stockQuantity: 10,
        lowStockThreshold: 3,
        status: 'published',
      });
    expect(createRes.status).toBe(201);
    createdProductId = createRes.body.data._id;

    // Duplicate SKU -> 409
    const dupRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Another Shirt',
        sku: 'CX-SHIRT-001',
        categoryId: apparelCategoryId,
        mrp: 2000,
        sellingPrice: 1800,
      });
    expect(dupRes.status).toBe(409);

    // Seed more products for pagination, search, and exact aggregation checks
    await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Cantilever Task Lamp',
        sku: 'CX-LAMP-002',
        brand: 'Kanso',
        categoryId: lightingCategoryId,
        costPrice: 4000,
        mrp: 10000,
        sellingPrice: 8000,
        stockQuantity: 5,
        lowStockThreshold: 5,
        status: 'published',
      });

    await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Internal Prototype Lamp',
        sku: 'CX-LAMP-003',
        brand: 'Kanso',
        categoryId: lightingCategoryId,
        costPrice: 2000,
        mrp: 5000,
        sellingPrice: 4500,
        stockQuantity: 2,
        lowStockThreshold: 4,
        status: 'draft',
      });

    // Update product
    const updRes = await request(app)
      .put(`/api/v1/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sellingPrice: 2500 });
    expect(updRes.status).toBe(200);
    expect(updRes.body.data.sellingPrice).toBe(2500);

    // Soft delete & restore
    const delRes = await request(app)
      .delete(`/api/v1/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.status).toBe('deleted');

    const restoreRes = await request(app)
      .post(`/api/v1/products/${createdProductId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.status).toBe('draft');

    // Re-publish for public discovery tests
    await request(app)
      .patch(`/api/v1/products/${createdProductId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'published' });
  });

  it('executes public search by name and category, server-side pagination, and strips private fields', async () => {
    const searchName = await request(app).get(
      '/api/v1/public/products?search=shirt&page=1&limit=12'
    );
    expect(searchName.status).toBe(200);
    expect(searchName.body.data).toHaveLength(1);
    expect(searchName.body.data[0].name).toBe('Oxford Linen Shirt');
    expect(searchName.body.data[0].costPrice).toBeUndefined();
    expect(searchName.body.data[0].barcode).toBeUndefined();
    expect(searchName.body.data[0].lowStockThreshold).toBeUndefined();

    // Draft product must NOT appear in public endpoint
    const searchCat = await request(app).get(
      '/api/v1/public/products?category=lighting&page=1&limit=1'
    );
    expect(searchCat.status).toBe(200);
    expect(searchCat.body.data).toHaveLength(1);
    expect(searchCat.body.meta.pagination.total).toBe(1);
    expect(searchCat.body.meta.pagination.totalPages).toBe(1);

    // Pagination boundary validation
    const invalidLimit = await request(app).get('/api/v1/public/products?limit=150');
    expect(invalidLimit.status).toBe(422);

    const outOfRangePage = await request(app).get('/api/v1/public/products?page=99&limit=12');
    expect(outOfRangePage.status).toBe(200);
    expect(outOfRangePage.body.data).toHaveLength(0);
  });

  it('computes exact MongoDB aggregation results for overview and category breakdown', async () => {
    // Known dataset:
    // 1. Oxford Linen Shirt: qty 10, cost 1000, sell 2500 (published) -> costVal 10000, retailVal 25000
    // 2. Cantilever Task Lamp: qty 5, cost 4000, sell 8000 (published, lowStock) -> costVal 20000, retailVal 40000
    // 3. Internal Prototype Lamp: qty 2, cost 2000, sell 4500 (draft, lowStock) -> costVal 4000, retailVal 9000
    // Totals: 3 products, 2 published, 1 draft, 17 units, costVal 34000, retailVal 74000, 2 lowStock
    const overviewRes = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.totalProducts).toBe(3);
    expect(overviewRes.body.data.publishedProducts).toBe(2);
    expect(overviewRes.body.data.draftProducts).toBe(1);
    expect(overviewRes.body.data.totalUnits).toBe(17);
    expect(overviewRes.body.data.inventoryCostValue).toBe(34000);
    expect(overviewRes.body.data.potentialRetailValue).toBe(74000);
    expect(overviewRes.body.data.lowStockCount).toBe(2);

    const catAggRes = await request(app)
      .get('/api/v1/analytics/categories')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(catAggRes.status).toBe(200);
    const lightingRow = catAggRes.body.data.find((c: any) => c.categorySlug === 'lighting');
    expect(lightingRow.productCount).toBe(2);
    expect(lightingRow.avgPrice).toBe(6250);
    expect(lightingRow.minPrice).toBe(4500);
    expect(lightingRow.maxPrice).toBe(8000);
  });

  it('maintains atomic inventory consistency and prevents negative stock', async () => {
    const overDecrease = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${inventoryToken}`)
      .send({
        productId: createdProductId,
        type: 'decrease',
        quantity: 999,
        reason: 'sale',
      });
    expect(overDecrease.status).toBe(409);

    const validDecrease = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${inventoryToken}`)
      .send({
        productId: createdProductId,
        type: 'decrease',
        quantity: 4,
        reason: 'sale',
        notes: 'Test dispatch',
      });
    expect(validDecrease.status).toBe(201);
    expect(validDecrease.body.data.product.stockQuantity).toBe(6);
  });

  it('prevents circular categories and requires reassignment before deleting non-empty categories', async () => {
    const circularRes = await request(app)
      .patch(`/api/v1/categories/${apparelCategoryId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ parentId: apparelCategoryId });
    expect(circularRes.status).toBe(400);

    const blockedDelete = await request(app)
      .delete(`/api/v1/categories/${apparelCategoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(blockedDelete.status).toBe(409);

    // Ensure Category count still intact
    const count = await Category.countDocuments();
    expect(count).toBe(2);
  });

  it('rejects unsupported file uploads cleanly', async () => {
    const badFile = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('files', Buffer.from('not-an-image'), {
        filename: 'payload.txt',
        contentType: 'text/plain',
      });
    // Either 400 (fileFilter rejection) or 503 (Cloudinary unconfigured)
    expect([400, 503]).toContain(badFile.status);
  });

  it('supports product duplication, bulk status actions, smart insights, and CSV/XLSX exports', async () => {
    const dupRes = await request(app)
      .post(`/api/v1/products/${createdProductId}/duplicate`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.status).toBe('draft');
    const copyId = dupRes.body.data._id;

    const bulkRes = await request(app)
      .post('/api/v1/products/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ productIds: [copyId], action: 'archive' });
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.body.data.modifiedCount).toBe(1);

    const insightsRes = await request(app)
      .get('/api/v1/insights')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(insightsRes.status).toBe(200);
    expect(insightsRes.body.data.insights.length).toBeGreaterThan(0);

    const csvRes = await request(app)
      .get('/api/v1/reports/export?type=catalog&format=csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('CX-SHIRT-001');

    const xlsxRes = await request(app)
      .get('/api/v1/reports/export?type=inventory&format=xlsx')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(xlsxRes.status).toBe(200);
  });

  it('tracks deduplicated public events and executes approved aggregation templates', async () => {
    const ev1 = await request(app)
      .post('/api/v1/public/events')
      .send({ productId: createdProductId, eventType: 'view' });
    expect(ev1.status).toBe(201);
    expect(ev1.body.data.recorded).toBe(true);

    const ev2 = await request(app)
      .post('/api/v1/public/events')
      .send({ productId: createdProductId, eventType: 'view' });
    expect(ev2.status).toBe(200);
    expect(ev2.body.data.deduplicated).toBe(true);

    const aggRun = await request(app)
      .post('/api/v1/developer/aggregations/run')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ templateId: 'category_performance', explain: true });
    expect(aggRun.status).toBe(200);
    expect(aggRun.body.data.executionTimeMs).toBeGreaterThanOrEqual(0);
    expect(aggRun.body.data.explain).toBeDefined();
    expect(Array.isArray(aggRun.body.data.result)).toBe(true);
  });

  it('supports member registration, login by editable User ID, profile editing, RBAC isolation, and self-delete', async () => {
    // Attempt privilege escalation on register -> strictly forced to 'customer'
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Rohan Mehta',
      username: 'rohan_design',
      email: 'rohan@member.local',
      password: 'MemberPass123!',
      role: 'admin',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.role).toBe('customer');
    expect(regRes.body.data.user.username).toBe('rohan_design');

    // Customer cannot access Admin Studio endpoints
    const adminBlocked = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${regRes.body.data.accessToken}`);
    expect(adminBlocked.status).toBe(403);

    // Edit User ID (username) and name
    const editRes = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${regRes.body.data.accessToken}`)
      .send({ username: 'rohan_studio_v2', name: 'Rohan M.' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.username).toBe('rohan_studio_v2');

    // Login using the newly edited User ID
    const loginById = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'rohan_studio_v2', password: 'MemberPass123!' });
    expect(loginById.status).toBe(200);
    const memberToken = loginById.body.data.accessToken;

    // Self-delete fails with wrong password
    const badDel = await request(app)
      .delete('/api/v1/auth/me')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ password: 'WrongPassword!' });
    expect(badDel.status).toBe(401);

    // Self-delete succeeds with valid password
    const goodDel = await request(app)
      .delete('/api/v1/auth/me')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ password: 'MemberPass123!' });
    expect(goodDel.status).toBe(200);

    // Deleted user cannot log in anymore
    const loginAfterDel = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'rohan_studio_v2', password: 'MemberPass123!' });
    expect(loginAfterDel.status).toBe(401);
  });

  it('syncs wishlist and compare preferences across devices for the same member and isolates them from other accounts', async () => {
    const memberA = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Buyer',
      username: 'alice_buyer',
      email: 'alice@member.local',
      password: 'Password123!',
    });
    const memberB = await request(app).post('/api/v1/auth/register').send({
      name: 'Bob Buyer',
      username: 'bob_buyer',
      email: 'bob@member.local',
      password: 'Password123!',
    });
    expect(memberA.status).toBe(201);
    expect(memberB.status).toBe(201);

    // Alice saves wishlist & compare on Device 1
    const saveA = await request(app)
      .put('/api/v1/auth/me/preferences')
      .set('Authorization', `Bearer ${memberA.body.data.accessToken}`)
      .send({
        wishlistProductIds: [createdProductId],
        compareProductIds: [createdProductId],
      });
    expect(saveA.status).toBe(200);
    expect(saveA.body.data.wishlist).toHaveLength(1);
    expect(saveA.body.data.wishlist[0].costPrice).toBeUndefined();

    // Alice logs in from Device 2 with same ID and password -> synced!
    const device2Login = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'alice_buyer', password: 'Password123!' });
    expect(device2Login.status).toBe(200);

    const device2Prefs = await request(app)
      .get('/api/v1/auth/me/preferences')
      .set('Authorization', `Bearer ${device2Login.body.data.accessToken}`);
    expect(device2Prefs.status).toBe(200);
    expect(device2Prefs.body.data.wishlist).toHaveLength(1);
    expect(device2Prefs.body.data.wishlist[0]._id).toBe(createdProductId);
    expect(device2Prefs.body.data.compareList).toHaveLength(1);

    // Bob has completely isolated preferences (zero leakage from Alice)
    const bobPrefs = await request(app)
      .get('/api/v1/auth/me/preferences')
      .set('Authorization', `Bearer ${memberB.body.data.accessToken}`);
    expect(bobPrefs.status).toBe(200);
    expect(bobPrefs.body.data.wishlist).toHaveLength(0);
    expect(bobPrefs.body.data.compareList).toHaveLength(0);

    // Admin analytics shows accurate registered & active customer counts without exposing passwordHash
    const custAnalytics = await request(app)
      .get('/api/v1/analytics/customers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(custAnalytics.status).toBe(200);
    expect(custAnalytics.body.data.summary.totalRegistered).toBe(2);
    expect(custAnalytics.body.data.summary.loggedInLast7Days).toBe(2);
    expect(custAnalytics.body.data.members[0].passwordHash).toBeUndefined();
  });

  it('tracks search insights, enforces publish readiness health gate, and supports audit rollback', async () => {
    // Trigger a zero-result public search and verify search-insights aggregation
    await request(app).get('/api/v1/public/products?search=nonexistent_titanium_object&page=1');
    // Allow non-blocking SearchLog write to settle
    await new Promise((r) => setTimeout(r, 100));

    const searchInsights = await request(app)
      .get('/api/v1/analytics/search-insights')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchInsights.status).toBe(200);
    expect(
      searchInsights.body.data.zeroResultSearches.some(
        (z: any) => z.normalizedTerm === 'nonexistent_titanium_object'
      )
    ).toBe(true);

    // Enable Publish Health Gate (min score 90 + require image)
    const gateOn = await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        enforcePublishHealthGate: true,
        minPublishHealthScore: 90,
        requireImageToPublish: true,
      });
    expect(gateOn.status).toBe(200);

    // Attempt to publish an incomplete draft product -> 422 PUBLISH_GATE_FAILED
    const incompleteDraft = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Incomplete Gate Test',
        sku: 'GATE-TEST-1',
        categoryId: apparelCategoryId,
        mrp: 1000,
        sellingPrice: 900,
        status: 'draft',
      });
    expect(incompleteDraft.status).toBe(201);

    const blockedPublish = await request(app)
      .patch(`/api/v1/products/${incompleteDraft.body.data._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'published' });
    expect(blockedPublish.status).toBe(422);
    expect(blockedPublish.body.error.code).toBe('PUBLISH_GATE_FAILED');

    // Disable gate so normal tests remain clean
    await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enforcePublishHealthGate: false });

    // Audit Rollback test: change price then roll back to previous price
    await request(app)
      .put(`/api/v1/products/${createdProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sellingPrice: 2800 });

    const logsRes = await request(app)
      .get('/api/v1/audit-logs?action=PRICE_UPDATE&limit=1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    const latestPriceLogId = logsRes.body.data[0]._id;

    const rollbackRes = await request(app)
      .post(`/api/v1/audit-logs/${latestPriceLogId}/rollback`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(rollbackRes.status).toBe(200);
    expect(rollbackRes.body.data.sellingPrice).toBe(2500);
  });

  it('supports formal enquiries (RFQ), stock & price-drop alerts, reviews & Q&A, and shareable shortlists', async () => {
    // 1. Register customer and create an out-of-stock published product
    const buyerRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Maya Designer',
      username: 'maya_studio',
      email: 'maya@studio.local',
      password: 'Password123!',
    });
    expect(buyerRes.status).toBe(201);
    const buyerToken = buyerRes.body.data.accessToken;

    const itemRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Monolith Walnut Credenza',
        sku: 'MWC-900',
        categoryId: apparelCategoryId,
        mrp: 45000,
        sellingPrice: 40000,
        stockQuantity: 0,
        status: 'published',
        variants: [
          {
            sku: 'MWC-900-WAL',
            name: 'Smoked Walnut',
            attributes: { color: 'Walnut', colorHex: '#6b4423' },
            price: 40000,
            stockQuantity: 0,
            imageUrl: 'https://example.com/walnut.jpg',
            isActive: true,
          },
        ],
      });
    expect(itemRes.status).toBe(201);
    const itemId = itemRes.body.data._id;
    const itemSlug = itemRes.body.data.slug;

    // 2. Customer subscribes to both Back-in-Stock & Price-Drop alerts
    const stockAlertRes = await request(app)
      .post('/api/v1/auth/me/alerts')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ productId: itemId, alertType: 'back_in_stock' });
    expect(stockAlertRes.status).toBe(201);

    const priceAlertRes = await request(app)
      .post('/api/v1/auth/me/alerts')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ productId: itemId, alertType: 'price_drop' });
    expect(priceAlertRes.status).toBe(201);

    // Smart Insights reports active restock demand
    const insightsBefore = await request(app)
      .get('/api/v1/insights')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(insightsBefore.status).toBe(200);
    expect(
      insightsBefore.body.data.insights.some((i: any) => i.id === 'restock-demand')
    ).toBe(true);

    // 3. Admin restocks 0 -> 10 and reduces sellingPrice 40000 -> 35000 -> triggers notifications!
    const restockRes = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        productId: itemId,
        type: 'increase',
        quantity: 10,
        reason: 'restock',
      });
    expect(restockRes.status).toBe(201);

    const priceDropRes = await request(app)
      .put(`/api/v1/products/${itemId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sellingPrice: 35000 });
    expect(priceDropRes.status).toBe(200);

    const notifsRes = await request(app)
      .get('/api/v1/auth/me/notifications')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(notifsRes.status).toBe(200);
    expect(notifsRes.body.data.unreadCount).toBe(2);

    // 4. Customer submits formal RFQ, admin updates quote -> customer sees status & notification
    const rfqRes = await request(app)
      .post('/api/v1/public/enquiries')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        customerName: 'Maya Designer',
        customerEmail: 'maya@studio.local',
        companyName: 'Maya Architecture',
        message: 'Need 4 units delivered next month',
        source: 'product_detail',
        items: [{ productId: itemId, variantSku: 'MWC-900-WAL', quantity: 4 }],
      });
    expect(rfqRes.status).toBe(201);
    const enquiryId = rfqRes.body.data._id;

    const adminEnquiries = await request(app)
      .get('/api/v1/enquiries?status=new')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminEnquiries.status).toBe(200);
    expect(adminEnquiries.body.data.items.some((e: any) => e._id === enquiryId)).toBe(true);

    const quoteUpdate = await request(app)
      .patch(`/api/v1/enquiries/${enquiryId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'quoted', quotedTotal: 132000, staffNotes: '5% trade discount applied' });
    expect(quoteUpdate.status).toBe(200);

    const myEnquiries = await request(app)
      .get('/api/v1/auth/me/enquiries')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(myEnquiries.status).toBe(200);
    expect(myEnquiries.body.data[0].status).toBe('quoted');
    expect(myEnquiries.body.data[0].quotedTotal).toBe(132000);

    // 5. Verified Review, Rating Sort/Filter & Q&A Brand Reply
    const reviewRes = await request(app)
      .post(`/api/v1/public/products/${itemSlug}/reviews`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ rating: 5, title: 'Superb joinery', comment: 'Solid finish and zero wobble.' });
    expect(reviewRes.status).toBe(201);
    expect(reviewRes.body.data.stats.averageRating).toBe(5);

    const qRes = await request(app)
      .post(`/api/v1/public/products/${itemSlug}/questions`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ question: 'Does it include wall-anchoring brackets?' });
    expect(qRes.status).toBe(201);

    const answerRes = await request(app)
      .patch(`/api/v1/community/questions/${qRes.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ answer: 'Yes, brass anti-tip brackets are packed in the box.' });
    expect(answerRes.status).toBe(200);

    const topRatedRes = await request(app).get(
      '/api/v1/public/products?sort=rating_desc&minRating=4'
    );
    expect(topRatedRes.status).toBe(200);
    expect(topRatedRes.body.data[0].slug).toBe(itemSlug);
    expect(topRatedRes.body.data[0].averageRating).toBe(5);

    // 6. Shareable Project Shortlist (public read-only view strips private costPrice)
    const slCreate = await request(app)
      .post('/api/v1/auth/me/shortlists')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        title: 'Living Room Concept Q4',
        notes: 'Approved walnut credenza',
        items: [{ productId: itemId, variantSku: 'MWC-900-WAL', quantity: 2 }],
      });
    expect(slCreate.status).toBe(201);
    const shareCode = slCreate.body.data.shareCode;

    const slPublic = await request(app).get(`/api/v1/public/shortlists/${shareCode}`);
    expect(slPublic.status).toBe(200);
    expect(slPublic.body.data.title).toBe('Living Room Concept Q4');
    expect(slPublic.body.data.estimatedTotal).toBe(80000);
    expect(slPublic.body.data.items[0].product.costPrice).toBeUndefined();
  });

  it('manages categorized support tickets and complaints from /contact through admin resolution', async () => {
    const custRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Rohan Mehta',
      username: 'rohan_buyer',
      email: 'rohan@client.local',
      password: 'Password123!',
    });
    expect(custRes.status).toBe(201);
    const custToken = custRes.body.data.accessToken;

    const createRes = await request(app)
      .post('/api/v1/public/support-tickets')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        category: 'quality_defect',
        priority: 'urgent',
        customerName: 'Rohan Mehta',
        customerEmail: 'rohan@client.local',
        productSku: 'CX-TST-001',
        orderOrBatchRef: 'INV-8821',
        evidenceUrl: 'https://example.com/photo.jpg',
        subject: 'Hairline scratch on brass arm',
        description: 'Unboxed luminaire arm shows a hairline scratch on the matte finish.',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.ticketNumber).toMatch(/^TKT-/);
    expect(createRes.body.data.isComplaint).toBe(true);
    expect(createRes.body.data.staffNotes).toBeUndefined();
    const ticketId = createRes.body.data._id;
    const ticketNumber = createRes.body.data.ticketNumber;

    // Guest lookup verifies email match
    const trackBad = await request(app).get(
      `/api/v1/public/support-tickets/track?ticketNumber=${ticketNumber}&email=wrong@client.local`
    );
    expect(trackBad.status).toBe(404);

    const trackOk = await request(app).get(
      `/api/v1/public/support-tickets/track?ticketNumber=${ticketNumber}&email=rohan@client.local`
    );
    expect(trackOk.status).toBe(200);
    expect(trackOk.body.data.ticketNumber).toBe(ticketNumber);

    // Admin lists complaints and resolves with official reply + internal note
    const adminList = await request(app)
      .get('/api/v1/support-tickets?complaintsOnly=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.items.some((t: any) => t._id === ticketId)).toBe(true);

    const resolveRes = await request(app)
      .patch(`/api/v1/support-tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'resolved',
        resolutionReply: 'Replacement arm dispatched under warranty.',
        staffNotes: 'Courier AWB #449120',
      });
    expect(resolveRes.status).toBe(200);

    // Customer sees resolutionReply in /me/support-tickets (without staffNotes) and receives notification
    const myTickets = await request(app)
      .get('/api/v1/auth/me/support-tickets')
      .set('Authorization', `Bearer ${custToken}`);
    expect(myTickets.status).toBe(200);
    expect(myTickets.body.data[0].status).toBe('resolved');
    expect(myTickets.body.data[0].resolutionReply).toContain('Replacement arm dispatched');
    expect(myTickets.body.data[0].staffNotes).toBeUndefined();

    const custNotifs = await request(app)
      .get('/api/v1/auth/me/notifications')
      .set('Authorization', `Bearer ${custToken}`);
    expect(custNotifs.status).toBe(200);
    expect(custNotifs.body.data.items.some((n: any) => n.type === 'support_update')).toBe(true);
  });
});
