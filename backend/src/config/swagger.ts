export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CatalogX — Intelligent Product Catalog API',
    version: '1.0.0',
    description:
      'RESTful API for CatalogX Product Catalog Management Platform. Supports MongoDB aggregation-powered discovery, server-side pagination, RBAC authentication, inventory atomic updates, analytics, and recovery.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'API & Database Health Check',
        tags: ['System'],
        responses: { '200': { description: 'Service healthy' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate administrator or staff user',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'admin@catalogx.studio' },
                  password: { type: 'string', format: 'password' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Authenticated with accessToken and HttpOnly refresh cookie' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotate refresh session and issue new access token',
        tags: ['Authentication'],
        responses: { '200': { description: 'New access token issued' } },
      },
    },
    '/auth/logout': {
      post: {
        summary: 'Revoke refresh session and clear cookies',
        tags: ['Authentication'],
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get authenticated user profile',
        tags: ['Authentication'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Current user' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/public/products': {
      get: {
        summary: 'Search, filter, and paginate published products via MongoDB aggregation',
        tags: ['Public Catalog'],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Matches name, category, SKU, brand, tags' },
          { name: 'category', in: 'query', schema: { type: 'string' }, description: 'Category slug, name, or ObjectId' },
          { name: 'collection', in: 'query', schema: { type: 'string' } },
          { name: 'brand', in: 'query', schema: { type: 'string' } },
          { name: 'availability', in: 'query', schema: { type: 'string', enum: ['in_stock', 'low_stock', 'out_of_stock', 'all'] } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'oldest', 'price_asc', 'price_desc', 'name_asc', 'name_desc', 'popular'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12, maximum: 100 } },
        ],
        responses: { '200': { description: 'Paginated published products with facets' } },
      },
    },
    '/public/products/{slug}': {
      get: {
        summary: 'Get published product details by slug (public fields only)',
        tags: ['Public Catalog'],
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Product details & related items' }, '404': { description: 'Not found' } },
      },
    },
    '/public/categories': {
      get: {
        summary: 'List active categories with published product counts',
        tags: ['Public Catalog'],
        responses: { '200': { description: 'Categories list' } },
      },
    },
    '/public/collections': {
      get: {
        summary: 'List published collections',
        tags: ['Public Catalog'],
        responses: { '200': { description: 'Collections list' } },
      },
    },
    '/public/events': {
      post: {
        summary: 'Track deduplicated view, enquiry_click, share, or qr_scan event',
        tags: ['Public Catalog'],
        responses: { '201': { description: 'Event recorded or deduplicated' } },
      },
    },
    '/products': {
      get: {
        summary: 'Admin product listing with aggregation search, filters & pagination',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Paginated admin products' } },
      },
      post: {
        summary: 'Create a new product',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Product created' }, '409': { description: 'Duplicate SKU' }, '422': { description: 'Validation failed' } },
      },
    },
    '/products/{id}': {
      get: {
        summary: 'Get full product details including health breakdown',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Product detail' } },
      },
      put: {
        summary: 'Update product record',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Updated product' } },
      },
      patch: {
        summary: 'Partially update product record',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Updated product' } },
      },
      delete: {
        summary: 'Soft delete product to Recovery Centre',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Product moved to Recovery Centre' } },
      },
    },
    '/products/{id}/duplicate': {
      post: {
        summary: 'Duplicate an existing product as a draft',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Duplicated product' } },
      },
    },
    '/products/{id}/restore': {
      post: {
        summary: 'Restore a soft-deleted product from Recovery Centre',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Product restored' } },
      },
    },
    '/products/{id}/status': {
      patch: {
        summary: 'Update product publication status',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Status updated' } },
      },
    },
    '/products/bulk': {
      post: {
        summary: 'Execute bulk actions on multiple products',
        tags: ['Admin Products'],
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Bulk action summary' } },
      },
    },
    '/categories': {
      get: { summary: 'List categories with product counts', tags: ['Categories'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Categories' } } },
      post: { summary: 'Create category', tags: ['Categories'], security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/collections': {
      get: { summary: 'List collections', tags: ['Collections'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Collections' } } },
      post: { summary: 'Create collection', tags: ['Collections'], security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/inventory': {
      get: { summary: 'Inventory list & valuation', tags: ['Inventory'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Inventory overview' } } },
    },
    '/inventory/adjustments': {
      post: { summary: 'Atomic stock increase/decrease/set adjustment', tags: ['Inventory'], security: [{ bearerAuth: [] }], responses: { '201': { description: 'Stock adjusted' }, '409': { description: 'Insufficient stock' } } },
    },
    '/inventory/history': {
      get: { summary: 'Inventory movement ledger', tags: ['Inventory'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Movements' } } },
    },
    '/analytics/overview': { get: { summary: 'Catalog overview aggregation', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Overview metrics' } } } },
    '/analytics/categories': { get: { summary: 'Category breakdown aggregation', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Category stats' } } } },
    '/analytics/inventory': { get: { summary: 'Stock availability aggregation', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Inventory stats' } } } },
    '/analytics/price-distribution': { get: { summary: 'Price range & margin bands aggregation', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Price distribution' } } } },
    '/analytics/product-trends': { get: { summary: 'Monthly creation & completeness trends', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Trends' } } } },
    '/analytics/engagement': { get: { summary: 'Product views and enquiry timeline', tags: ['Analytics'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Engagement metrics' } } } },
  },
};
