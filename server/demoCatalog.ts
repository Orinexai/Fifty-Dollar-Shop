import type {
  AppliedCoupon,
  WCCategory,
  WCGlobalAttribute,
  WCOrder,
  WCPaymentGateway,
  WCProduct,
  WCReview,
  WCShippingMethod,
  WCVariation,
} from '../src/types/woocommerce.js';

export const DEMO_CATEGORIES: WCCategory[] = [
  {
    id: 10,
    name: 'Electronics',
    slug: 'electronics',
    parent: 0,
    description: 'Smart Tech. Smarter Living.',
    display: 'default',
    image: {
      id: 1001,
      src: '/src/assets/images/cat_electronics_1795814192567.jpg',
      name: 'Electronics',
      alt: 'Matte black laptop and titanium smartphone on travertine desk',
    },
    menu_order: 1,
    count: 5,
  },
  {
    id: 20,
    name: 'Fashion',
    slug: 'fashion',
    parent: 0,
    description: 'Style That Speaks.',
    display: 'default',
    image: {
      id: 1002,
      src: '/src/assets/images/cat_fashion_1795814193598.jpg',
      name: 'Fashion',
      alt: 'Luxury structured beige calfskin handbag on stone pedestal',
    },
    menu_order: 2,
    count: 4,
  },
  {
    id: 30,
    name: 'Home & Living',
    slug: 'home-living',
    parent: 0,
    description: 'Make Your Home Special.',
    display: 'default',
    image: {
      id: 1003,
      src: '/src/assets/images/cat_home_living_1795814193885.jpg',
      name: 'Home & Living',
      alt: 'Modern architectural living room with cream armchair and oak table',
    },
    menu_order: 3,
    count: 2,
  },
];

export const DEMO_PRODUCTS: WCProduct[] = [
  {
    id: 101,
    name: 'Premium Wireless Headphones',
    slug: 'premium-wireless-headphones',
    permalink: '/product/premium-wireless-headphones',
    type: 'variable',
    status: 'publish',
    featured: true,
    description:
      '<p>Precision-tuned 40mm planar magnetic drivers paired with adaptive hybrid noise cancellation and supple lambskin ear cushions. Crafted with anodized champagne-gold accents and 45 hours of continuous wireless playback.</p>',
    short_description:
      '<p>Studio-grade active noise cancelling headphones with champagne-gold hardware and 45-hour battery life.</p>',
    sku: 'LM-AUD-01',
    price: '159.99',
    regular_price: '199.99',
    sale_price: '159.99',
    on_sale: true,
    purchasable: true,
    total_sales: 342,
    stock_status: 'instock',
    stock_quantity: 24,
    manage_stock: true,
    categories: [{ id: 10, name: 'Electronics', slug: 'electronics' }],
    tags: [{ id: 1, name: 'Trending', slug: 'trending' }],
    images: [
      {
        id: 2001,
        src: '/src/assets/images/prod_headphones_1795814193517.jpg',
        name: 'Premium Wireless Headphones',
        alt: 'Matte black and champagne gold wireless headphones',
      },
      {
        id: 2002,
        src: '/src/assets/images/cat_electronics_1795814192567.jpg',
        name: 'Studio Desk Setup',
        alt: 'Studio desk setup',
      },
    ],
    attributes: [
      {
        id: 1,
        name: 'Color',
        slug: 'pa_color',
        position: 0,
        visible: true,
        variation: true,
        options: ['Obsidian Gold', 'Matte Charcoal'],
      },
    ],
    default_attributes: [{ id: 1, name: 'Color', option: 'Obsidian Gold' }],
    variations: [1011, 1012],
    related_ids: [102, 103, 104],
    average_rating: '4.8',
    rating_count: 64,
    date_created: '2026-11-20T10:00:00',
    weight: '285g',
  },
  {
    id: 102,
    name: 'Smart Fitness Watch',
    slug: 'smart-fitness-watch',
    permalink: '/product/smart-fitness-watch',
    type: 'variable',
    status: 'publish',
    featured: true,
    description:
      '<p>Brushed gold bezel and sapphire crystal AMOLED display paired with full-grain stitched saddle leather strap. Tracks HRV, sleep recovery, dual-band GPS, and smart notifications for up to 10 days per charge.</p>',
    short_description:
      '<p>Titanium & brushed-gold smart timepiece with sapphire crystal and stitched leather strap.</p>',
    sku: 'LM-WTC-02',
    price: '129.99',
    regular_price: '149.99',
    sale_price: '129.99',
    on_sale: true,
    purchasable: true,
    total_sales: 289,
    stock_status: 'instock',
    stock_quantity: 18,
    manage_stock: true,
    categories: [{ id: 10, name: 'Electronics', slug: 'electronics' }],
    tags: [{ id: 1, name: 'Trending', slug: 'trending' }],
    images: [
      {
        id: 2003,
        src: '/src/assets/images/prod_smartwatch_1795814195058.jpg',
        name: 'Smart Fitness Watch',
        alt: 'Smart Fitness Watch with brushed gold bezel',
      },
    ],
    attributes: [
      {
        id: 1,
        name: 'Color',
        slug: 'pa_color',
        position: 0,
        visible: true,
        variation: true,
        options: ['Saddle Gold', 'Obsidian Black'],
      },
    ],
    default_attributes: [{ id: 1, name: 'Color', option: 'Saddle Gold' }],
    variations: [1021, 1022],
    related_ids: [101, 103, 107],
    average_rating: '4.7',
    rating_count: 51,
    date_created: '2026-11-18T10:00:00',
    weight: '52g',
  },
  {
    id: 103,
    name: 'Wireless Earbuds Pro',
    slug: 'wireless-earbuds-pro',
    permalink: '/product/wireless-earbuds-pro',
    type: 'simple',
    status: 'publish',
    featured: true,
    description:
      '<p>Pocket-sized acoustic clarity with spatial audio calibration, wireless Mag-charge case, and IPX5 sweat resistance. Engineered for crisp voice calls and seamless multi-device switching.</p>',
    short_description:
      '<p>Spatial audio wireless earbuds with champagne-accent charging case and active noise cancellation.</p>',
    sku: 'LM-AUD-03',
    price: '74.99',
    regular_price: '99.99',
    sale_price: '74.99',
    on_sale: true,
    purchasable: true,
    total_sales: 410,
    stock_status: 'instock',
    stock_quantity: 42,
    manage_stock: true,
    categories: [{ id: 10, name: 'Electronics', slug: 'electronics' }],
    tags: [{ id: 1, name: 'Trending', slug: 'trending' }],
    images: [
      {
        id: 2004,
        src: '/assets/products/earbuds.svg',
        name: 'Wireless Earbuds Pro',
        alt: 'Wireless Earbuds Pro in white and gold charging case',
      },
    ],
    attributes: [],
    default_attributes: [],
    variations: [],
    related_ids: [101, 102, 104],
    average_rating: '4.9',
    rating_count: 92,
    date_created: '2026-11-16T10:00:00',
    weight: '48g',
  },
  {
    id: 104,
    name: '4K Digital Camera',
    slug: '4k-digital-camera',
    permalink: '/product/4k-digital-camera',
    type: 'simple',
    status: 'publish',
    featured: true,
    description:
      '<p>Compact APS-C mirrorless system featuring machined aluminum exposure dials, f/2.0 prime optics, and cinema-grade 4K 60fps capture for travel and editorial photography.</p>',
    short_description:
      '<p>Compact mirrorless 4K camera with tactile aluminum dials and fast prime lens.</p>',
    sku: 'LM-CAM-04',
    price: '245.99',
    regular_price: '299.99',
    sale_price: '245.99',
    on_sale: true,
    purchasable: true,
    total_sales: 195,
    stock_status: 'instock',
    stock_quantity: 9,
    manage_stock: true,
    categories: [{ id: 10, name: 'Electronics', slug: 'electronics' }],
    tags: [{ id: 1, name: 'Trending', slug: 'trending' }],
    images: [
      {
        id: 2005,
        src: '/src/assets/images/prod_camera_1795814195217.jpg',
        name: '4K Digital Camera',
        alt: 'Matte black 4K mirrorless digital camera',
      },
    ],
    attributes: [],
    default_attributes: [],
    variations: [],
    related_ids: [101, 102, 111],
    average_rating: '4.8',
    rating_count: 37,
    date_created: '2026-11-15T10:00:00',
    weight: '410g',
  },
  {
    id: 105,
    name: 'Leather Backpack',
    slug: 'leather-backpack',
    permalink: '/product/leather-backpack',
    type: 'variable',
    status: 'publish',
    featured: false,
    description:
      '<p>Hand-finished pebble-grain calfskin backpack with padded 16-inch laptop sleeve, brushed champagne-gold hardware, and water-repellent lining.</p>',
    short_description:
      '<p>Structured full-grain leather backpack with padded laptop compartment and gold clasp.</p>',
    sku: 'LM-FSH-05',
    price: '89.99',
    regular_price: '89.99',
    sale_price: '',
    on_sale: false,
    purchasable: true,
    total_sales: 520,
    stock_status: 'instock',
    stock_quantity: 16,
    manage_stock: true,
    categories: [{ id: 20, name: 'Fashion', slug: 'fashion' }],
    tags: [{ id: 2, name: 'Best Seller', slug: 'best-seller' }],
    images: [
      {
        id: 2006,
        src: '/assets/products/backpack.svg',
        name: 'Leather Backpack',
        alt: 'Black structured leather backpack with gold clasp',
      },
    ],
    attributes: [
      {
        id: 2,
        name: 'Size',
        slug: 'pa_size',
        position: 0,
        visible: true,
        variation: true,
        options: ['Everyday 16L', 'Travel 22L'],
      },
    ],
    default_attributes: [{ id: 2, name: 'Size', option: 'Everyday 16L' }],
    variations: [1051, 1052],
    related_ids: [106, 107, 110],
    average_rating: '4.8',
    rating_count: 118,
    date_created: '2026-11-14T10:00:00',
    weight: '980g',
  },
  {
    id: 106,
    name: 'Designer Sunglasses',
    slug: 'designer-sunglasses',
    permalink: '/product/designer-sunglasses',
    type: 'simple',
    status: 'publish',
    featured: false,
    description:
      '<p>Hand-beveled Italian acetate frames with polarized UV400 smoked lenses and gold-plated bridge detailing.</p>',
    short_description:
      '<p>Italian acetate polarized sunglasses with subtle gold-plated bridge accents.</p>',
    sku: 'LM-FSH-06',
    price: '79.99',
    regular_price: '79.99',
    sale_price: '',
    on_sale: false,
    purchasable: true,
    total_sales: 465,
    stock_status: 'instock',
    stock_quantity: 30,
    manage_stock: true,
    categories: [{ id: 20, name: 'Fashion', slug: 'fashion' }],
    tags: [{ id: 2, name: 'Best Seller', slug: 'best-seller' }],
    images: [
      {
        id: 2007,
        src: '/assets/products/sunglasses.svg',
        name: 'Designer Sunglasses',
        alt: 'Black and gold designer sunglasses',
      },
    ],
    attributes: [],
    default_attributes: [],
    variations: [],
    related_ids: [105, 107, 110],
    average_rating: '4.7',
    rating_count: 84,
    date_created: '2026-11-12T10:00:00',
    weight: '34g',
  },
  {
    id: 107,
    name: 'Analog Watch',
    slug: 'analog-watch',
    permalink: '/product/analog-watch',
    type: 'simple',
    status: 'publish',
    featured: false,
    description:
      '<p>Minimalist 40mm Swiss-quartz dress watch with brushed champagne-gold case, matte obsidian dial, and vegetable-tanned leather strap.</p>',
    short_description:
      '<p>Minimalist 40mm gold-cased dress timepiece with obsidian dial and leather strap.</p>',
    sku: 'LM-FSH-07',
    price: '129.99',
    regular_price: '129.99',
    sale_price: '',
    on_sale: false,
    purchasable: true,
    total_sales: 492,
    stock_status: 'instock',
    stock_quantity: 14,
    manage_stock: true,
    categories: [{ id: 20, name: 'Fashion', slug: 'fashion' }],
    tags: [{ id: 2, name: 'Best Seller', slug: 'best-seller' }],
    images: [
      {
        id: 2008,
        src: '/assets/products/watch.svg',
        name: 'Analog Watch',
        alt: 'Minimalist gold and black analog dress watch',
      },
    ],
    attributes: [],
    default_attributes: [],
    variations: [],
    related_ids: [102, 105, 106],
    average_rating: '4.8',
    rating_count: 103,
    date_created: '2026-11-11T10:00:00',
    weight: '64g',
  },
  {
    id: 108,
    name: 'Travel Mug',
    slug: 'travel-mug',
    permalink: '/product/travel-mug',
    type: 'simple',
    status: 'publish',
    featured: false,
    description:
      '<p>Double-wall vacuum-insulated 18/8 stainless steel tumbler with ceramic interior coating for pure coffee aroma and 12-hour heat retention.</p>',
    short_description:
      '<p>Matte-black ceramic-lined insulated travel tumbler with brushed gold collar.</p>',
    sku: 'LM-HOM-08',
    price: '29.99',
    regular_price: '29.99',
    sale_price: '',
    on_sale: false,
    purchasable: true,
    total_sales: 615,
    stock_status: 'instock',
    stock_quantity: 55,
    manage_stock: true,
    categories: [{ id: 30, name: 'Home & Living', slug: 'home-living' }],
    tags: [{ id: 2, name: 'Best Seller', slug: 'best-seller' }],
    images: [
      {
        id: 2009,
        src: '/assets/products/travel-mug.svg',
        name: 'Travel Mug',
        alt: 'Matte black insulated travel mug with gold rim',
      },
    ],
    attributes: [],
    default_attributes: [],
    variations: [],
    related_ids: [109, 105, 101],
    average_rating: '4.6',
    rating_count: 144,
    date_created: '2026-11-10T10:00:00',
    weight: '290g',
  },
  {
    id: 109,
    name: 'Sculpted Bouclé Lounge Chair',
    slug: 'sculpted-boucle-lounge-chair',
    permalink: '/product/sculpted-boucle-lounge-chair',
    type: 'simple',
    status: 'publish',
    featured: false,
    description:
      '<p>Upholstered in Belgian cream bouclé over a kiln-dried solid oak frame. Designed for architectural warmth and generous reading comfort.</p>',
    short_description:
      '<p>Belgian bouclé accent armchair on solid walnut-stained oak legs.</p>',
    sku: 'LM-HOM-09',
    price: '549.00',
    regular_price: '649.00',
    sale_price: '549.00',
    on_sale: true,
    purchasable: true,
    total_sales: 88,
    stock_status: 'instock',
    stock_quantity: 5,
    manage_stock: true,
    categories: [{ id: 30, name: 'Home & Living', slug: 'home-living' }],
    tags: [],
    images: [
      {
        id: 2010,
        src: '/src/assets/images/cat_home_living_1795814193885.jpg',
        name: 'Sculpted Bouclé Lounge Chair',
        alt: 'Cream boucle lounge chair in sunlit living room',
      },
    ],
    attributes: [],
    default_attributes: [],
    variations: [],
    related_ids: [108, 110],
    average_rating: '4.9',
    rating_count: 29,
    date_created: '2026-11-08T10:00:00',
    weight: '18kg',
  },
  {
    id: 110,
    name: 'Atelier Structured Calfskin Tote',
    slug: 'atelier-structured-calfskin-tote',
    permalink: '/product/atelier-structured-calfskin-tote',
    type: 'simple',
    status: 'publish',
    featured: false,
    description:
      '<p>Supple warm-beige Italian calfskin handbag with turn-lock champagne gold clasp, detachable shoulder strap, and suede-lined interior compartments.</p>',
    short_description:
      '<p>Warm beige calfskin leather handbag with champagne-gold turn-lock clasp.</p>',
    sku: 'LM-FSH-10',
    price: '256.00',
    regular_price: '320.00',
    sale_price: '256.00',
    on_sale: true,
    purchasable: true,
    total_sales: 210,
    stock_status: 'instock',
    stock_quantity: 11,
    manage_stock: true,
    categories: [{ id: 20, name: 'Fashion', slug: 'fashion' }],
    tags: [],
    images: [
      {
        id: 2011,
        src: '/src/assets/images/cat_fashion_1795814193598.jpg',
        name: 'Atelier Structured Calfskin Tote',
        alt: 'Structured warm beige calfskin leather tote bag',
      },
    ],
    attributes: [],
    default_attributes: [],
    variations: [],
    related_ids: [105, 106, 107],
    average_rating: '4.9',
    rating_count: 71,
    date_created: '2026-11-05T10:00:00',
    weight: '720g',
  },
  {
    id: 111,
    name: 'Studio Titanium Desk Kit',
    slug: 'studio-titanium-desk-kit',
    permalink: '/product/studio-titanium-desk-kit',
    type: 'simple',
    status: 'publish',
    featured: false,
    description:
      '<p>Machined aluminum laptop riser paired with a 15W magnetic fast-charging titanium smartphone stand for clutter-free executive workspaces.</p>',
    short_description:
      '<p>Precision aluminum workstation riser and magnetic wireless charging dock.</p>',
    sku: 'LM-ELC-11',
    price: '119.00',
    regular_price: '119.00',
    sale_price: '',
    on_sale: false,
    purchasable: true,
    total_sales: 132,
    stock_status: 'instock',
    stock_quantity: 21,
    manage_stock: true,
    categories: [{ id: 10, name: 'Electronics', slug: 'electronics' }],
    tags: [],
    images: [
      {
        id: 2012,
        src: '/src/assets/images/cat_electronics_1795814192567.jpg',
        name: 'Studio Titanium Desk Kit',
        alt: 'Laptop and smartphone on minimalist travertine desk',
      },
    ],
    attributes: [],
    default_attributes: [],
    variations: [],
    related_ids: [101, 104],
    average_rating: '4.7',
    rating_count: 19,
    date_created: '2026-11-02T10:00:00',
    weight: '620g',
  },
];

export const DEMO_VARIATIONS: Record<number, WCVariation[]> = {
  101: [
    {
      id: 1011,
      sku: 'LM-AUD-01-GLD',
      price: '159.99',
      regular_price: '199.99',
      sale_price: '159.99',
      on_sale: true,
      stock_status: 'instock',
      stock_quantity: 14,
      manage_stock: true,
      image: {
        id: 2001,
        src: '/src/assets/images/prod_headphones_1795814193517.jpg',
        name: 'Obsidian Gold',
        alt: 'Obsidian Gold Headphones',
      },
      attributes: [{ id: 1, name: 'Color', option: 'Obsidian Gold' }],
      description: 'Obsidian Gold edition',
    },
    {
      id: 1012,
      sku: 'LM-AUD-01-CHR',
      price: '169.99',
      regular_price: '199.99',
      sale_price: '169.99',
      on_sale: true,
      stock_status: 'instock',
      stock_quantity: 10,
      manage_stock: true,
      image: {
        id: 2001,
        src: '/src/assets/images/prod_headphones_1795814193517.jpg',
        name: 'Matte Charcoal',
        alt: 'Matte Charcoal Headphones',
      },
      attributes: [{ id: 1, name: 'Color', option: 'Matte Charcoal' }],
      description: 'Matte Charcoal edition',
    },
  ],
  102: [
    {
      id: 1021,
      sku: 'LM-WTC-02-SAD',
      price: '129.99',
      regular_price: '149.99',
      sale_price: '129.99',
      on_sale: true,
      stock_status: 'instock',
      stock_quantity: 12,
      manage_stock: true,
      image: {
        id: 2003,
        src: '/src/assets/images/prod_smartwatch_1795814195058.jpg',
        name: 'Saddle Gold',
        alt: 'Saddle Gold Smartwatch',
      },
      attributes: [{ id: 1, name: 'Color', option: 'Saddle Gold' }],
      description: '',
    },
    {
      id: 1022,
      sku: 'LM-WTC-02-BLK',
      price: '124.99',
      regular_price: '149.99',
      sale_price: '124.99',
      on_sale: true,
      stock_status: 'instock',
      stock_quantity: 6,
      manage_stock: true,
      image: {
        id: 2003,
        src: '/src/assets/images/prod_smartwatch_1795814195058.jpg',
        name: 'Obsidian Black',
        alt: 'Obsidian Black Smartwatch',
      },
      attributes: [{ id: 1, name: 'Color', option: 'Obsidian Black' }],
      description: '',
    },
  ],
  105: [
    {
      id: 1051,
      sku: 'LM-FSH-05-16L',
      price: '89.99',
      regular_price: '89.99',
      sale_price: '',
      on_sale: false,
      stock_status: 'instock',
      stock_quantity: 10,
      manage_stock: true,
      image: null,
      attributes: [{ id: 2, name: 'Size', option: 'Everyday 16L' }],
      description: '',
    },
    {
      id: 1052,
      sku: 'LM-FSH-05-22L',
      price: '109.99',
      regular_price: '109.99',
      sale_price: '',
      on_sale: false,
      stock_status: 'instock',
      stock_quantity: 6,
      manage_stock: true,
      image: null,
      attributes: [{ id: 2, name: 'Size', option: 'Travel 22L' }],
      description: '',
    },
  ],
};

export const DEMO_REVIEWS: Record<number, WCReview[]> = {
  101: [
    {
      id: 5001,
      date_created: '2026-11-22T14:20:00',
      product_id: 101,
      status: 'approved',
      reviewer: 'Sarah Johnson',
      review: '<p>Amazing quality and super fast delivery. The noise cancellation is whisper-quiet and the champagne-gold finish looks extraordinary in person.</p>',
      rating: 5,
      verified: true,
    },
    {
      id: 5002,
      date_created: '2026-11-19T09:15:00',
      product_id: 101,
      status: 'approved',
      reviewer: 'Marcus Vance',
      review: '<p>Balanced soundstage with genuine acoustic depth. Easily rivals headphones twice this price.</p>',
      rating: 5,
      verified: true,
    },
  ],
};

export const DEMO_ATTRIBUTES: WCGlobalAttribute[] = [
  {
    id: 1,
    name: 'Color',
    slug: 'pa_color',
    type: 'select',
    order_by: 'menu_order',
    has_archives: false,
    terms: [
      { id: 11, name: 'Obsidian Gold', slug: 'obsidian-gold', count: 2 },
      { id: 12, name: 'Matte Charcoal', slug: 'matte-charcoal', count: 1 },
      { id: 13, name: 'Saddle Gold', slug: 'saddle-gold', count: 1 },
    ],
  },
  {
    id: 2,
    name: 'Size',
    slug: 'pa_size',
    type: 'select',
    order_by: 'menu_order',
    has_archives: false,
    terms: [
      { id: 21, name: 'Everyday 16L', slug: 'everyday-16l', count: 1 },
      { id: 22, name: 'Travel 22L', slug: 'travel-22l', count: 1 },
    ],
  },
];

export const DEMO_SHIPPING_METHODS: WCShippingMethod[] = [
  {
    id: 'free_shipping:1',
    instanceId: 1,
    methodId: 'free_shipping',
    title: 'Complimentary Express Shipping (Orders Over $50)',
    description: '2–3 business days tracked courier delivery',
    cost: 0,
    minAmount: 50,
    zoneName: 'Worldwide',
  },
  {
    id: 'flat_rate:2',
    instanceId: 2,
    methodId: 'flat_rate',
    title: 'Priority Next-Day Air',
    description: 'Guaranteed next business day arrival',
    cost: 18,
    zoneName: 'Worldwide',
  },
];

export const DEMO_PAYMENT_GATEWAYS: WCPaymentGateway[] = [
  {
    id: 'cod',
    title: 'Cash on Delivery',
    description: 'Pay upon courier arrival with complimentary delivery.',
    order: 1,
    enabled: true,
    method_title: 'Cash on Delivery',
    method_description: 'Collect payment upon delivery.',
  },
  {
    id: 'bacs',
    title: 'Direct Bank Transfer',
    description: 'Settle via direct bank transfer after order confirmation.',
    order: 2,
    enabled: true,
    method_title: 'Direct Bank Transfer',
    method_description: 'Direct wire or local bank transfer.',
  },
];

export const demoOrdersStore: WCOrder[] = [];

export function queryDemoProducts(params: {
  page?: number;
  perPage?: number;
  category?: string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  stockStatus?: string;
  onSale?: boolean;
  featured?: boolean;
  sort?: string;
  attribute?: string;
  attributeTerm?: string;
}) {
  let list = [...DEMO_PRODUCTS];

  if (params.category) {
    const catParam = params.category.toLowerCase();
    list = list.filter((p) =>
      p.categories.some(
        (c) => String(c.id) === catParam || c.slug.toLowerCase() === catParam
      )
    );
  }

  if (params.search) {
    const q = params.search.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categories.some((c) => c.name.toLowerCase().includes(q)) ||
        p.attributes.some((a) => a.options.some((o) => o.toLowerCase().includes(q)))
    );
  }

  if (params.minPrice) {
    const min = Number(params.minPrice);
    if (Number.isFinite(min)) list = list.filter((p) => Number(p.price) >= min);
  }

  if (params.maxPrice) {
    const max = Number(params.maxPrice);
    if (Number.isFinite(max)) list = list.filter((p) => Number(p.price) <= max);
  }

  if (params.stockStatus) {
    list = list.filter((p) => p.stock_status === params.stockStatus);
  }

  if (params.onSale) {
    list = list.filter((p) => p.on_sale);
  }

  if (params.featured) {
    list = list.filter((p) => p.featured);
  }

  if (params.attribute && params.attributeTerm) {
    const attrObj = DEMO_ATTRIBUTES.find((a) => a.slug === params.attribute);
    const termObj = attrObj?.terms.find((t) => String(t.id) === params.attributeTerm);
    if (termObj) {
      list = list.filter((p) =>
        p.attributes.some((a) => a.options.includes(termObj.name))
      );
    }
  }

  switch (params.sort) {
    case 'popularity':
      list.sort((a, b) => b.total_sales - a.total_sales);
      break;
    case 'price_asc':
      list.sort((a, b) => Number(a.price) - Number(b.price));
      break;
    case 'price_desc':
      list.sort((a, b) => Number(b.price) - Number(a.price));
      break;
    case 'rating':
      list.sort((a, b) => Number(b.average_rating) - Number(a.average_rating));
      break;
    case 'latest':
    default:
      list.sort((a, b) => b.date_created.localeCompare(a.date_created));
      break;
  }

  const page = Math.max(1, params.page || 1);
  const perPage = Math.max(1, params.perPage || 12);
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage;

  return {
    products: list.slice(start, start + perPage),
    total,
    totalPages,
    page,
    perPage,
  };
}

export function validateDemoCoupon(
  code: string,
  items: Array<{ productId: number; price: number; quantity: number }>
): AppliedCoupon | null {
  const upper = code.trim().toUpperCase();
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  if (upper === 'LUXE20' || upper === 'SAVE20') {
    return {
      code: upper,
      discountType: 'percent',
      amount: 20,
      discountTotal: Number((subtotal * 0.2).toFixed(2)),
      description: '20% seasonal savings',
    };
  }
  if (upper === 'WELCOME15') {
    return {
      code: upper,
      discountType: 'fixed_cart',
      amount: 15,
      discountTotal: Math.min(subtotal, 15),
      description: '$15 welcome privilege',
    };
  }
  return null;
}
