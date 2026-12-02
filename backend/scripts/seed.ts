import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { Category } from '../src/models/Category.js';
import { Collection } from '../src/models/Collection.js';
import { Product } from '../src/models/Product.js';
import { Settings } from '../src/models/Settings.js';

dotenv.config();

const DEMO_CATEGORIES = [
  {
    name: 'Lighting',
    slug: 'lighting',
    description: 'Architectural lamps, desk luminaires, and ambient studio fixtures.',
    imageUrl:
      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80',
    displayOrder: 1,
  },
  {
    name: 'Audio & Acoustics',
    slug: 'audio-acoustics',
    description: 'Precision listening equipment, studio monitors, and acoustic objects.',
    imageUrl:
      'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=900&q=80',
    displayOrder: 2,
  },
  {
    name: 'Workspace Furniture',
    slug: 'workspace-furniture',
    description: 'Minimalist desks, ergonomic seating, and modular timber storage.',
    imageUrl:
      'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=900&q=80',
    displayOrder: 3,
  },
  {
    name: 'Timepieces & Objects',
    slug: 'timepieces-objects',
    description: 'Mechanical horology, anodized desk clocks, and tactile everyday carry.',
    imageUrl:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
    displayOrder: 4,
  },
  {
    name: 'Apparel & Textiles',
    slug: 'apparel-textiles',
    description: 'Heavyweight organic cotton essentials and architectural outerwear.',
    imageUrl:
      'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80',
    displayOrder: 5,
  },
];

const DEMO_COLLECTIONS = [
  {
    name: 'Monolith Series 01',
    slug: 'monolith-series-01',
    description: 'Precision milled black aluminum and smoked glass studio essentials.',
    coverImage:
      'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=1200&q=80',
    type: 'featured' as const,
    isFeatured: true,
    isPublished: true,
    displayOrder: 1,
  },
  {
    name: 'Autumn Atelier Edit',
    slug: 'autumn-atelier-edit',
    description: 'Curated tactile pieces in warm walnut, brushed brass, and merino wool.',
    coverImage:
      'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=1200&q=80',
    type: 'seasonal' as const,
    isFeatured: true,
    isPublished: true,
    displayOrder: 2,
  },
  {
    name: 'Acoustic Architecture',
    slug: 'acoustic-architecture',
    description: 'Studio-grade sound hardware engineered for reference listening rooms.',
    coverImage:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=80',
    type: 'editorial' as const,
    isFeatured: false,
    isPublished: true,
    displayOrder: 3,
  },
];

async function runSeed() {
  if (!process.env.MONGODB_URI) {
    console.error('Error: MONGODB_URI is not set in backend/.env');
    process.exit(1);
  }

  await connectDatabase(process.env.MONGODB_URI);

  await Settings.updateOne(
    { key: 'global' },
    { $setOnInsert: { key: 'global', businessName: 'CatalogX Studio', currency: 'INR' } },
    { upsert: true }
  );

  const categoryMap = new Map<string, string>();
  for (const cat of DEMO_CATEGORIES) {
    const existing = await Category.findOne({ slug: cat.slug });
    if (existing) {
      categoryMap.set(cat.slug, existing._id.toString());
    } else {
      const created = await Category.create(cat);
      categoryMap.set(cat.slug, created._id.toString());
    }
  }

  const collectionMap = new Map<string, string>();
  for (const col of DEMO_COLLECTIONS) {
    const existing = await Collection.findOne({ slug: col.slug });
    if (existing) {
      collectionMap.set(col.slug, existing._id.toString());
    } else {
      const created = await Collection.create(col);
      collectionMap.set(col.slug, created._id.toString());
    }
  }

  const demoProducts = [
    {
      name: 'Kanso Cantilever Desk Lamp',
      slug: 'kanso-cantilever-desk-lamp',
      sku: 'CX-LGT-001',
      brand: 'Kanso Industrial',
      categorySlug: 'lighting',
      collectionSlugs: ['monolith-series-01'],
      shortDescription: 'CNC-machined matte black aluminum task luminaire with 97 CRI optics.',
      detailedDescription:
        'Engineered for architectural drafting and deep focus work, the Kanso Cantilever Desk Lamp combines a balanced counterweight arm with high-CRI flicker-free LED diffusion and tactile rotary dimming.',
      costPrice: 6800,
      mrp: 14900,
      sellingPrice: 12400,
      taxRate: 18,
      stockQuantity: 24,
      lowStockThreshold: 6,
      isFeatured: true,
      status: 'published' as const,
      tags: ['demo', 'lighting', 'aluminum', 'minimal'],
      specifications: [
        { key: 'Material', value: 'Anodized 6061 Aluminum' },
        { key: 'Color Rendering', value: '97+ CRI', unit: 'Ra' },
        { key: 'Color Temperature', value: '2700K - 4500K', unit: 'K' },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1000&q=80',
          isCover: true,
          order: 0,
          alt: 'Kanso Cantilever Desk Lamp front studio view',
        },
        {
          url: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=1000&q=80',
          isCover: false,
          order: 1,
          alt: 'Kanso Lamp detail',
        },
      ],
      variants: [
        {
          sku: 'CX-LGT-001-BLK',
          name: 'Obsidian Matte',
          attributes: { color: 'Obsidian Matte', material: 'Aluminum' },
          price: 12400,
          stockQuantity: 16,
          isActive: true,
        },
        {
          sku: 'CX-LGT-001-SLV',
          name: 'Raw Silver',
          attributes: { color: 'Raw Silver', material: 'Aluminum' },
          price: 12900,
          stockQuantity: 8,
          isActive: true,
        },
      ],
      seoTitle: 'Kanso Cantilever Desk Lamp | CatalogX Studio',
      seoDescription: 'CNC-machined matte black architectural desk lamp with 97 CRI lighting.',
    },
    {
      name: 'Reference Planar Headphones M2',
      slug: 'reference-planar-headphones-m2',
      sku: 'CX-AUD-002',
      brand: 'Sonora Labs',
      categorySlug: 'audio-acoustics',
      collectionSlugs: ['monolith-series-01', 'acoustic-architecture'],
      shortDescription: 'Open-back planar magnetic studio headphones with lambskin earpads.',
      detailedDescription:
        'Built around ultra-thin planar diaphragms, the Reference M2 delivers effortless transient speed and studio-flat midrange accuracy for mastering engineers and serious listeners.',
      costPrice: 18500,
      mrp: 36000,
      sellingPrice: 31500,
      taxRate: 18,
      stockQuantity: 9,
      lowStockThreshold: 5,
      isFeatured: true,
      status: 'published' as const,
      tags: ['demo', 'audio', 'planar', 'studio'],
      specifications: [
        { key: 'Driver Type', value: '100mm Planar Magnetic' },
        { key: 'Impedance', value: '32', unit: 'Ohms' },
        { key: 'Weight', value: '385', unit: 'grams' },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80',
          isCover: true,
          order: 0,
          alt: 'Reference Planar Headphones M2',
        },
        {
          url: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1000&q=80',
          isCover: false,
          order: 1,
          alt: 'Headphones side detail',
        },
      ],
      variants: [],
      seoTitle: 'Reference Planar Headphones M2 | CatalogX',
      seoDescription: 'Open-back planar magnetic studio headphones engineered by Sonora Labs.',
    },
    {
      name: 'Atelier Solid Walnut Studio Desk',
      slug: 'atelier-solid-walnut-studio-desk',
      sku: 'CX-FRN-003',
      brand: 'Formwerk',
      categorySlug: 'workspace-furniture',
      collectionSlugs: ['autumn-atelier-edit'],
      shortDescription: 'Kiln-dried American walnut worktable with concealed cable trough.',
      detailedDescription:
        'Hand-finished in natural matte oil, the Atelier Studio Desk pairs a beveled 32mm solid walnut slab with powder-coated architectural steel trestles and an integrated power bay.',
      costPrice: 29000,
      mrp: 54000,
      sellingPrice: 46500,
      taxRate: 18,
      stockQuantity: 4,
      lowStockThreshold: 5,
      isFeatured: true,
      status: 'published' as const,
      tags: ['demo', 'furniture', 'walnut', 'desk'],
      specifications: [
        { key: 'Dimensions', value: '1600 x 800 x 740', unit: 'mm' },
        { key: 'Timber', value: 'Solid American Walnut' },
        { key: 'Frame', value: 'Powder-coated Carbon Steel' },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=1000&q=80',
          isCover: true,
          order: 0,
          alt: 'Atelier Solid Walnut Studio Desk',
        },
        {
          url: 'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=1000&q=80',
          isCover: false,
          order: 1,
          alt: 'Atelier Desk workspace setting',
        },
      ],
      variants: [],
      seoTitle: 'Atelier Solid Walnut Studio Desk | CatalogX',
      seoDescription: 'Solid American walnut studio desk with concealed cable management.',
    },
    {
      name: 'Chronos Field Chronograph 40mm',
      slug: 'chronos-field-chronograph-40mm',
      sku: 'CX-TMP-004',
      brand: 'Vespera Horology',
      categorySlug: 'timepieces-objects',
      collectionSlugs: ['monolith-series-01'],
      shortDescription: 'Bead-blasted titanium case with sapphire crystal and Swiss quartz movement.',
      detailedDescription:
        'A legible instrument timepiece stripped of visual noise. Features Grade 5 titanium housing, Super-LumiNova indices, and a quick-release FKM fluoroelastomer strap.',
      costPrice: 11200,
      mrp: 22000,
      sellingPrice: 18900,
      taxRate: 18,
      stockQuantity: 15,
      lowStockThreshold: 4,
      isFeatured: true,
      status: 'published' as const,
      tags: ['demo', 'watch', 'titanium', 'chronograph'],
      specifications: [
        { key: 'Case Diameter', value: '40', unit: 'mm' },
        { key: 'Water Resistance', value: '100', unit: 'meters' },
        { key: 'Crystal', value: 'Domed Sapphire with AR' },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1000&q=80',
          isCover: true,
          order: 0,
          alt: 'Chronos Field Chronograph 40mm',
        },
        {
          url: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=1000&q=80',
          isCover: false,
          order: 1,
          alt: 'Chronograph dial closeup',
        },
      ],
      variants: [],
      seoTitle: 'Chronos Field Chronograph 40mm | CatalogX',
      seoDescription: 'Grade 5 titanium field chronograph with sapphire crystal.',
    },
    {
      name: 'Heavyweight Boxy Studio Tee 320GSM',
      slug: 'heavyweight-boxy-studio-tee-320gsm',
      sku: 'CX-APP-005',
      brand: 'Atelier Loom',
      categorySlug: 'apparel-textiles',
      collectionSlugs: ['autumn-atelier-edit'],
      shortDescription: '100% organic combed cotton jersey knitted at 320 GSM.',
      detailedDescription:
        'Cut with a structured boxy silhouette and double-ribbed collar that holds its architecture wash after wash. Garment-dyed in small batches for deep matte saturation.',
      costPrice: 850,
      mrp: 2499,
      sellingPrice: 1950,
      taxRate: 5,
      stockQuantity: 42,
      lowStockThreshold: 10,
      isFeatured: false,
      status: 'published' as const,
      tags: ['demo', 'apparel', 'cotton', 'shirt', 'tshirt'],
      specifications: [
        { key: 'Fabric Weight', value: '320', unit: 'GSM' },
        { key: 'Composition', value: '100% Organic Cotton' },
        { key: 'Fit', value: 'Structured Boxy' },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1000&q=80',
          isCover: true,
          order: 0,
          alt: 'Heavyweight Boxy Studio Tee',
        },
        {
          url: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1000&q=80',
          isCover: false,
          order: 1,
          alt: 'Studio Tee alternate color',
        },
      ],
      variants: [
        {
          sku: 'CX-APP-005-M-BLK',
          name: 'Charcoal / M',
          attributes: { size: 'M', color: 'Charcoal' },
          price: 1950,
          stockQuantity: 20,
          isActive: true,
        },
        {
          sku: 'CX-APP-005-L-BLK',
          name: 'Charcoal / L',
          attributes: { size: 'L', color: 'Charcoal' },
          price: 1950,
          stockQuantity: 22,
          isActive: true,
        },
      ],
      seoTitle: 'Heavyweight Boxy Studio Tee 320GSM | CatalogX',
      seoDescription: '320 GSM organic combed cotton t-shirt by Atelier Loom.',
    },
    {
      name: 'Linear Brass Pendant Light',
      slug: 'linear-brass-pendant-light',
      sku: 'CX-LGT-006',
      brand: 'Kanso Industrial',
      categorySlug: 'lighting',
      collectionSlugs: ['autumn-atelier-edit'],
      shortDescription: 'Suspended brushed brass architectural light bar for dining and conference tables.',
      detailedDescription:
        'A 1400mm suspended brass profile housing warm 2700K linear LEDs behind a frosted polycarbonate diffuser.',
      costPrice: 12000,
      mrp: 24500,
      sellingPrice: 21000,
      taxRate: 18,
      stockQuantity: 0,
      lowStockThreshold: 3,
      isFeatured: false,
      status: 'published' as const,
      tags: ['demo', 'lighting', 'brass', 'pendant'],
      specifications: [
        { key: 'Length', value: '1400', unit: 'mm' },
        { key: 'Finish', value: 'Brushed Unlacquered Brass' },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1524484485831-a92ffc0de03f?auto=format&fit=crop&w=1000&q=80',
          isCover: true,
          order: 0,
          alt: 'Linear Brass Pendant Light',
        },
      ],
      variants: [],
      seoTitle: 'Linear Brass Pendant Light | CatalogX',
      seoDescription: 'Architectural brushed brass suspended pendant light.',
    },
    {
      name: 'Studio Monitor Speaker Pair S4',
      slug: 'studio-monitor-speaker-pair-s4',
      sku: 'CX-AUD-007',
      brand: 'Sonora Labs',
      categorySlug: 'audio-acoustics',
      collectionSlugs: ['acoustic-architecture'],
      shortDescription: 'Active nearfield reference monitors with woven Kevlar woofers.',
      detailedDescription:
        'Bi-amplified 120W studio monitors tuned for tight low-end extension and pinpoint stereo imaging in compact editing suites.',
      costPrice: 14500,
      mrp: 28000,
      sellingPrice: 24900,
      taxRate: 18,
      stockQuantity: 11,
      lowStockThreshold: 4,
      isFeatured: false,
      status: 'published' as const,
      tags: ['demo', 'speakers', 'monitors', 'studio'],
      specifications: [
        { key: 'Amplification', value: '120W Class-AB Bi-Amp' },
        { key: 'Frequency Response', value: '45Hz - 24kHz' },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=1000&q=80',
          isCover: true,
          order: 0,
          alt: 'Studio Monitor Speaker Pair S4',
        },
      ],
      variants: [],
      seoTitle: 'Studio Monitor Speaker Pair S4 | CatalogX',
      seoDescription: 'Bi-amplified nearfield studio reference monitors.',
    },
    {
      name: 'Drafting Ergonomic Task Chair',
      slug: 'drafting-ergonomic-task-chair',
      sku: 'CX-FRN-008',
      brand: 'Formwerk',
      categorySlug: 'workspace-furniture',
      collectionSlugs: ['monolith-series-01'],
      shortDescription: 'Breathable woven elastomer suspension seating with synchronized tilt.',
      detailedDescription:
        'Designed for 10-hour studio sessions, featuring die-cast aluminum base, 4D armrests, and dynamic lumbar tension adjustment.',
      costPrice: 16000,
      mrp: 32000,
      sellingPrice: 27900,
      taxRate: 18,
      stockQuantity: 7,
      lowStockThreshold: 5,
      isFeatured: false,
      status: 'draft' as const,
      tags: ['demo', 'chair', 'ergonomic'],
      specifications: [
        { key: 'Base', value: 'Die-cast Aluminum' },
        { key: 'Weight Capacity', value: '135', unit: 'kg' },
      ],
      images: [],
      variants: [],
      seoTitle: '',
      seoDescription: '',
    },
  ];

  let insertedCount = 0;
  for (const item of demoProducts) {
    const exists = await Product.exists({ sku: item.sku });
    if (exists) continue;

    const categoryId = categoryMap.get(item.categorySlug);
    if (!categoryId) continue;

    const collectionIds = item.collectionSlugs
      .map((s) => collectionMap.get(s))
      .filter((id): id is string => Boolean(id));

    await Product.create({
      name: item.name,
      slug: item.slug,
      sku: item.sku,
      brand: item.brand,
      categoryId,
      collectionIds,
      shortDescription: item.shortDescription,
      detailedDescription: item.detailedDescription,
      costPrice: item.costPrice,
      mrp: item.mrp,
      sellingPrice: item.sellingPrice,
      currency: 'INR',
      taxRate: item.taxRate,
      stockManagementMode: item.variants.length > 0 ? 'variant' : 'product',
      stockQuantity: item.stockQuantity,
      lowStockThreshold: item.lowStockThreshold,
      specifications: item.specifications,
      images: item.images,
      variants: item.variants,
      tags: item.tags,
      seoTitle: item.seoTitle,
      seoDescription: item.seoDescription,
      status: item.status,
      isFeatured: item.isFeatured,
    });
    insertedCount += 1;
  }

  console.log(
    `[CatalogX Seed] Completed idempotent seed: ${insertedCount} new demo product(s) inserted.`
  );
  await disconnectDatabase();
}

runSeed().catch(async (err) => {
  console.error('[CatalogX Seed] Failed:', err);
  await disconnectDatabase();
  process.exit(1);
});
