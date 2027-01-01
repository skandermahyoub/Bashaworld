/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Unified Retail & Operations Data Model
 */

export type StoreId = 'shisha' | 'vape' | 'perfume' | 'boutique' | 'pets';

export interface Store {
  id: StoreId;
  nameAr: string;
  nameEn: string;
  slug: string;
  tagline: string;
  description: string;
  coverImage: string;
  accentColor: string;
  accentBg: string;
  accentBorder: string;
  badge: string;
  iconName: string;
  active: boolean;
  order: number;
}

export interface Category {
  id: string;
  storeId: StoreId;
  nameAr: string;
  nameEn: string;
  slug: string;
  icon?: string;
  order: number;
}

export interface Brand {
  id: string;
  storeId: StoreId;
  name: string;
  logo?: string;
}

export interface ProductVariant {
  id: string;
  productId: string;
  title: string;
  sku: string;
  barcode: string;
  price: number;
  costPrice: number;
  stock: number;
  image?: string;
  attributes: Record<string, string>; // e.g. { 'الحجم': '50ml', 'اللون': 'أسود' }
}

export interface CustomAttributeDefinition {
  id: string;
  storeId?: StoreId | 'all';
  nameAr: string;
  key: string;
  type: 'text' | 'select' | 'number';
  options?: string[]; // for select type
  required?: boolean;
}

export interface DynamicAttributes {
  // Store dynamic & user-defined custom attributes dictionary
  [key: string]: any;
  // Perfume
  volume?: string;
  perfumeSize?: string;
  concentration?: string;
  perfumeConcentration?: string;
  scentFamily?: string;
  scentNotes?: string;
  originCountry?: string;
  gender?: string;
  
  // Vape
  wattage?: string;
  coilResistance?: string;
  batteryCapacity?: string;
  nicotineStrength?: string;
  puffCount?: string;

  // Pets
  animalType?: string;
  petAgeRange?: string;
  petWeight?: string;
  petUsageType?: string;

  // Shisha
  shishaType?: string;
  shishaHeight?: string;
  shishaMaterial?: string;
  hoseCount?: number;
  flavorOrigin?: string;

  // Boutique
  boutiqueMaterial?: string;
  occasion?: string;
  dimensions?: string;
  color?: string;
  size?: string;
}

export interface Product {
  id: string;
  nameAr: string;
  nameEn?: string;
  description: string;
  shortDescription: string;
  mainImage: string;
  gallery: string[];
  storeId: StoreId;
  categoryId: string;
  subCategoryId?: string;
  brand: string;
  sku: string;
  barcode: string;
  sellingPrice: number;
  costPrice: number;
  comparePrice?: number;
  stock: number;
  branchStock?: Record<string, number>;
  minStockThreshold: number;
  allowBackorder?: boolean;
  storageLocation?: string;
  unit: string;
  status: 'active' | 'draft' | 'archived';
  featured: boolean;
  bestseller: boolean;
  isNew: boolean;
  showOnHome?: boolean;
  availableForOrder?: boolean;
  showPrice?: boolean;
  showAddToCart?: boolean;
  sortOrder?: number;
  tags: string[];
  variants?: ProductVariant[];
  dynamicAttributes?: DynamicAttributes;
  reviewsCount?: number;
  averageRating?: number;
  seo?: {
    slug?: string;
    metaTitle?: string;
    metaDescription?: string;
  };
  updatedAt?: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  customerName: string;
  customerPhone?: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface Branch {
  id: string;
  nameAr: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  isDefault: boolean;
  active: boolean;
  createdAt: string;
}

export interface StockTransferItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
}

export interface StockTransfer {
  id: string;
  transferNumber: string;
  fromBranchId: string;
  fromBranchName: string;
  toBranchId: string;
  toBranchName: string;
  items: StockTransferItem[];
  status: 'pending' | 'in_transit' | 'received' | 'cancelled';
  notes?: string;
  createdBy: string;
  createdAt: string;
  receivedBy?: string;
  receivedAt?: string;
}

export type InventoryMovementType = 
  | 'sale' 
  | 'online_order' 
  | 'purchase' 
  | 'return' 
  | 'adjustment' 
  | 'damage' 
  | 'transfer' 
  | 'stock_count';

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  variantId?: string;
  type: InventoryMovementType;
  quantity: number; // positive (added) or negative (deducted)
  beforeStock: number;
  afterStock: number;
  reason: string;
  userName: string;
  date: string;
  referenceId?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  area?: string;
  ordersCount: number;
  totalSpent: number;
  averageOrderValue: number;
  lastOrderDate?: string;
  preferredStoreId?: StoreId;
  loyaltyPoints: number;
  tier: 'bronze' | 'silver' | 'gold' | 'vip';
  walletBalance: number;
  notes?: string;
  tags: string[];
  createdAt: string;
}

export type OrderStatus = 
  | 'pending' 
  | 'confirmed' 
  | 'preparing' 
  | 'ready' 
  | 'assigned' 
  | 'out_for_delivery' 
  | 'delivered' 
  | 'cancelled' 
  | 'returned' 
  | 'partially_returned' 
  | 'refunded';

export interface OrderItem {
  productId: string;
  variantId?: string;
  nameAr: string;
  storeId: StoreId;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  totalPrice: number;
  image?: string;
}

export interface OrderTimelineEvent {
  status: OrderStatus;
  timestamp: string;
  userName: string;
  note?: string;
}

export interface CustomerLocation {
  lat: number;
  lng: number;
  mapsUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerCity: string;
  customerArea?: string;
  customerNotes?: string;
  customerLocation?: CustomerLocation;
  branchId?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  loyaltyPointsUsed?: number;
  loyaltyDiscount?: number;
  couponCode?: string;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  paymentMethod: 'cash_on_delivery' | 'card' | 'bank_transfer' | 'wallet' | 'branch_pickup';
  paymentStatus: 'unpaid' | 'paid' | 'refunded';
  walletName?: string;
  transferReference?: string;
  transferReceiptUrl?: string;
  paymentVerificationStatus?: 'not_required' | 'pending_review' | 'verified' | 'rejected';
  deliveryOtp?: string;
  deliverySignatureName?: string;
  timeline: OrderTimelineEvent[];
  assignedDriverId?: string;
  deliveryStatus?: string;
  deliveryNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceItem {
  productId: string;
  variantId?: string;
  nameAr: string;
  storeId: StoreId;
  quantity: number;
  unitPrice: number;
  discount: number;
  totalPrice: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  storeId: StoreId;
  shiftId: string;
  cashierName: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  tax: number;
  shippingFee?: number;
  total: number;
  paymentMethod: 'cash' | 'card' | 'bank_transfer' | 'wallet' | 'split';
  cashAmount?: number;
  cardAmount?: number;
  walletAmount?: number;
  walletName?: string;
  paidAmount: number;
  remainingAmount?: number;
  changeAmount?: number;
  notes?: string;
  qrData: string;
  barcode: string;
  status: 'completed' | 'voided' | 'refunded';
  date: string;
  time: string;
  createdAt: string;
}

export interface CashierShift {
  id: string;
  storeId: StoreId;
  cashierId: string;
  cashierName: string;
  startTime: string;
  endTime?: string;
  openingCash: number;
  expectedCash: number;
  actualCash?: number;
  difference?: number;
  totalSales: number;
  cashSales: number;
  cardSales: number;
  walletSales?: number;
  expensesTotal: number;
  returnsTotal: number;
  status: 'open' | 'closed';
  notes?: string;
}

export interface Supplier {
  id: string;
  name: string;
  company: string;
  contactPerson: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  categories: string[];
  paymentTerms: string;
  notes?: string;
  active: boolean;
}

export type PurchaseOrderStatus = 
  | 'draft' 
  | 'approved' 
  | 'ordered' 
  | 'partially_received' 
  | 'received' 
  | 'cancelled';

export interface PurchaseOrderItem {
  productId: string;
  productName: string;
  quantity: number;
  cost: number;
  receivedQty: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  storeId: StoreId;
  items: PurchaseOrderItem[];
  totalCost: number;
  status: PurchaseOrderStatus;
  expectedDelivery?: string;
  paidAmount: number;
  remainingAmount: number;
  notes?: string;
  createdAt: string;
  receivedAt?: string;
}

export interface StockCountItem {
  productId: string;
  productName: string;
  sku: string;
  barcode: string;
  systemStock: number;
  countedStock: number;
  difference: number;
  adjusted: boolean;
}

export interface StockCountSession {
  id: string;
  sessionNumber: string;
  storeId: StoreId;
  startedAt: string;
  completedAt?: string;
  status: 'in_progress' | 'approved' | 'rejected';
  items: StockCountItem[];
  conductedBy: string;
  approvedBy?: string;
  notes?: string;
}

export interface ReturnRecord {
  id: string;
  returnNumber: string;
  referenceType: 'order' | 'invoice';
  referenceId: string;
  storeId: StoreId;
  customerId?: string;
  customerName: string;
  productId: string;
  productName: string;
  quantity: number;
  reason: string;
  condition: 'like_new' | 'opened' | 'damaged';
  refundAmount: number;
  refundMethod: 'cash' | 'card' | 'wallet' | 'exchange';
  status: 'requested' | 'approved' | 'rejected' | 'received' | 'refunded' | 'completed';
  returnedToInventory: boolean;
  notes?: string;
  createdAt: string;
}

export interface DeliveryRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  driverName: string;
  driverPhone: string;
  status: 'waiting' | 'assigned' | 'picked_up' | 'on_the_way' | 'delivered' | 'failed';
  address: string;
  customerName: string;
  customerPhone: string;
  deliveryFee: number;
  notes?: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed' | 'free_shipping';
  discountValue: number;
  minOrder: number;
  maxDiscount?: number;
  startDate: string;
  endDate: string;
  usageLimit: number;
  timesUsed: number;
  applicableStores?: StoreId[]; // empty means all stores
  active: boolean;
}

export interface Offer {
  id: string;
  title: string;
  storeId?: StoreId;
  bannerImage?: string;
  discountPercent: number;
  type: 'flash_sale' | 'bundle' | 'category' | 'store';
  badgeText: string;
  startDate: string;
  endDate: string;
  active: boolean;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  category: 'rent' | 'utilities' | 'packaging' | 'salaries' | 'maintenance' | 'hospitality' | 'other';
  storeId: StoreId;
  date: string;
  notes?: string;
  createdBy: string;
}

export type RoleName = 
  | 'Owner' 
  | 'Admin' 
  | 'Store Manager' 
  | 'Cashier' 
  | 'Inventory Manager' 
  | 'Sales' 
  | 'Delivery' 
  | 'Marketing';

export interface UserPermission {
  key: string;
  labelAr: string;
  category: string;
  enabled: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: RoleName;
  storeId?: StoreId; // if scoped to a specific store
  active: boolean;
  avatar?: string;
}

export interface AuditLog {
  id: string;
  userName: string;
  userRole: string;
  action: string;
  entity: string;
  oldValue?: string;
  newValue?: string;
  date: string;
  time: string;
  ipAddress?: string;
}

export interface PaymentWallet {
  id: string;
  name: string;
  accountNumber: string;
  accountName: string;
  logo?: string;
  isActive: boolean;
  sortOrder: number;
  instructions?: string;
}

export interface ShippingZone {
  id: string;
  zoneName: string;
  deliveryFee: number;
  currency: string;
  estimatedHours: string;
  estimatedTimeText?: string;
  isActive: boolean;
  sortOrder: number;
  notes?: string;
  zoneGroup?: 'aden' | 'governorate';
  farzaName?: string;
}

export type CurrencyCode = 'YER' | 'YER_OLD' | 'SAR' | 'USD';

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  image: string;
  buttonText: string;
  buttonLink?: string;
  targetStoreId?: StoreId | 'all';
  isActive: boolean;
  sortOrder: number;
}

export interface PopupModalConfig {
  enabled: boolean;
  type: 'promo' | 'age_gate' | 'announcement';
  title: string;
  message: string;
  badge?: string;
  image?: string;
  actionText?: string;
  actionLink?: string;
  discountCode?: string;
  showOncePerSession?: boolean;
}

export interface LoyaltyTierRule {
  id: 'bronze' | 'silver' | 'gold' | 'vip';
  nameAr: string;
  minTotalSpent: number; // in YER
  earnMultiplier: number; // e.g., 1, 1.25, 1.5, 2
  perkSummary: string;
}

export interface LoyaltyProgramConfig {
  enabled: boolean;
  programTitle: string;
  programSubtitle: string;
  pointUnitName: string; // e.g., 'نقطة' or 'نقطة باشا'
  earnSpendAmount: number; // spend X YER...
  earnPointsPerStep: number; // ...to earn Y points
  redeemPointValue: number; // 1 point = Z YER discount
  minOrderToEarn: number; // minimum order subtotal (YER) to earn points
  minOrderToRedeem: number; // minimum order subtotal (YER) to redeem points
  minPointsToRedeem: number; // minimum customer points required to redeem
  maxRedeemPercentOfOrder: number; // max % of eligible subtotal payable via points (1..100)
  welcomeBonusPoints: number; // bonus points granted on customer's first order
  allowWithCoupons: boolean; // whether points can be combined with discount coupons
  earnOnShipping: boolean; // whether shipping fee counts toward earning points
  applicableStores: StoreId[]; // empty = all stores
  expiryDays: number; // 0 = never expires
  termsAndConditions: string[];
  tiers: LoyaltyTierRule[];
}

export interface AppSettings {
  storeNameAr: string;
  storeNameEn: string;
  sloganAr?: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  city?: string;
  district?: string;
  branchOrigin?: string;
  currency: string;
  activeCurrency?: CurrencyCode;
  exchangeRates?: {
    YER: number;
    YER_OLD?: number;
    SAR: number;
    USD: number;
  };
  vatRate: number; // e.g. 0% or 15%
  enableVat: boolean;
  freeShippingThreshold: number;
  defaultShippingFee: number;
  loyaltyPointsRatio: number; // 1 point per X spent
  loyaltyRedeemRatio: number; // 1 point = X YER discount
  loyaltyConfig?: LoyaltyProgramConfig;
  receiptFooterMessage: string;
  demoMode: boolean;

  // Visual Customization & Layout
  themeMode?: 'dark' | 'light';
  headerAnnouncement?: string;
  showHeaderAnnouncement?: boolean;
  footerAbout?: string;
  footerCopyright?: string;
  socialLinks?: {
    facebook?: string;
    instagram?: string;
    tiktok?: string;
    snapchat?: string;
    telegram?: string;
    whatsapp?: string;
  };

  // Wallets, Delivery & Sliders
  paymentWallets?: PaymentWallet[];
  shippingZones?: ShippingZone[];
  heroSlides?: HeroSlide[];
  popupConfig?: PopupModalConfig;
  newsTickerItems?: NewsTickerItem[];
  updatedAt?: string;
}

export interface CartItem {
  product: Product;
  variant?: ProductVariant;
  quantity: number;
  selectedAttributes?: Record<string, string>;
}

export interface HeldPOSCart {
  id: string;
  label: string;
  storeId: StoreId;
  customerId?: string;
  customerName?: string;
  discountPercent: number;
  items: Array<{
    productId: string;
    nameAr: string;
    quantity: number;
    unitPrice: number;
    discount: number;
  }>;
  heldAt: string;
}

export interface OfflinePOSInvoice {
  id: string;
  queuedAt: string;
  payload: Omit<Invoice, 'id' | 'invoiceNumber' | 'qrData' | 'barcode' | 'date' | 'time' | 'createdAt'>;
}

export interface RestockAlert {
  id: string;
  productId: string;
  productName: string;
  phone: string;
  createdAt: string;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface Poll {
  id: string;
  question: string;
  description?: string;
  options: PollOption[];
  active: boolean;
  endsAt?: string;
  createdAt: string;
}

export interface MagazineArticle {
  id: string;
  slug?: string;
  title: string;
  subtitle: string;
  seoTitle?: string;
  seoDescription?: string;
  keywords?: string[];
  storeId: StoreId;
  coverImage: string;
  content: string;
  authorName: string;
  readTimeMinutes: number;
  publishedAt: string;
  featured: boolean;
  active: boolean;
  relatedProductIds: string[];
  tags: string[];
}

export interface NewsTickerItem {
  id: string;
  label: string;
  tag: string;
  filterKey?: 'offers' | 'bestseller' | 'new' | 'popular' | StoreId;
  active: boolean;
}
