/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Unified RBAC, Identity & Permission Matrix
 */

import { StoreId } from './index';

// 1. Unified Official Roles
export type UserRole =
  | 'owner'
  | 'admin'
  | 'cashier'
  | 'inventory_manager'
  | 'delivery';

// 2. Real User Profile stored in Supabase: public.profiles (id = auth.uid())
export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  active: boolean;
  phone?: string;
  avatar?: string;
  storeIds?: StoreId[];
  storeId?: StoreId | 'all';
  createdAt: string;
  updatedAt: string;
}

// 3. Granular System Permissions
export type Permission =
  // Products
  | 'products.view'
  | 'products.create'
  | 'products.edit'
  | 'products.delete'
  | 'products.stock'
  // Orders & Sales
  | 'orders.view'
  | 'orders.create'
  | 'orders.manage'
  | 'orders.delivery_status'
  // POS Cashier
  | 'pos.access'
  | 'pos.shift_manage'
  // Inventory & Stock
  | 'inventory.view'
  | 'inventory.adjust'
  | 'inventory.stock_count'
  // CRM Customers
  | 'customers.view'
  | 'customers.manage'
  // Coupons & Promotions
  | 'coupons.view'
  | 'coupons.manage'
  // Reports & Analytics
  | 'reports.view'
  | 'reports.financial'
  // Team & RBAC
  | 'team.view'
  | 'team.manage'
  | 'team.roles'
  // Delivery Operations
  | 'delivery.view'
  | 'delivery.update'
  // System Administration
  | 'admin.access'
  | 'settings.manage'
  | 'audit.view';

// 4. Central Role-to-Permissions Matrix (Principle of Least Privilege)
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  owner: [
    'products.view',
    'products.create',
    'products.edit',
    'products.delete',
    'products.stock',
    'orders.view',
    'orders.create',
    'orders.manage',
    'orders.delivery_status',
    'pos.access',
    'pos.shift_manage',
    'inventory.view',
    'inventory.adjust',
    'inventory.stock_count',
    'customers.view',
    'customers.manage',
    'coupons.view',
    'coupons.manage',
    'reports.view',
    'reports.financial',
    'team.view',
    'team.manage',
    'team.roles',
    'delivery.view',
    'delivery.update',
    'admin.access',
    'settings.manage',
    'audit.view',
  ],

  admin: [
    'products.view',
    'products.create',
    'products.edit',
    'products.delete',
    'products.stock',
    'orders.view',
    'orders.create',
    'orders.manage',
    'orders.delivery_status',
    'pos.access',
    'pos.shift_manage',
    'inventory.view',
    'inventory.adjust',
    'inventory.stock_count',
    'customers.view',
    'customers.manage',
    'coupons.view',
    'coupons.manage',
    'reports.view',
    'reports.financial',
    'team.view',
    'team.manage', // Can manage non-owner staff, CANNOT create/modify/delete Owner
    'delivery.view',
    'delivery.update',
    'admin.access',
    'settings.manage',
    'audit.view',
  ],

  cashier: [
    'pos.access',
    'pos.shift_manage',
    'orders.create',
    'orders.view',
    'products.view',
    'customers.view',
    'customers.manage',
    'coupons.view',
  ],

  inventory_manager: [
    'products.view',
    'products.stock', // Stock quantity adjustment ONLY (no price/cost/create/delete)
    'inventory.view',
    'inventory.adjust',
    'inventory.stock_count',
  ],

  delivery: [
    'delivery.view',
    'delivery.update',
    'orders.delivery_status',
  ],
};

// 5. Central Permission Checker Helper
export function hasPermission(role: UserRole | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  const permissions = ROLE_PERMISSIONS[role];
  if (!permissions) return false;
  return permissions.includes(permission);
}

// 6. Role Metadata & Arabic Labels
export interface RoleMeta {
  role: UserRole;
  labelAr: string;
  descriptionAr: string;
  badgeColor: string;
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleMeta> = {
  owner: {
    role: 'owner',
    labelAr: 'مالك النظام (Owner)',
    descriptionAr: 'صلاحيات مطلقة لإدارة المتاجر، الحسابات، الإيرادات والمستخدمين',
    badgeColor: 'bg-pink-500/20 text-pink-400 border border-pink-500/40',
  },
  admin: {
    role: 'admin',
    labelAr: 'المدير العام (Admin)',
    descriptionAr: 'إدارة العمليات اليومية، المنتجات، الموظفين والتقارير المالية',
    badgeColor: 'bg-purple-500/20 text-purple-400 border border-purple-500/40',
  },
  cashier: {
    role: 'cashier',
    labelAr: 'كاشير مبيعات (Cashier)',
    descriptionAr: 'استخدام نقطة البيع POS وإصدار الفواتير وتحصيل المدفوعات',
    badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40',
  },
  inventory_manager: {
    role: 'inventory_manager',
    labelAr: 'مسؤول مستودع (Inventory Manager)',
    descriptionAr: 'إدارة المخزون، الحركات المخزنية، التوريدات ومحاضر الجرد',
    badgeColor: 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40',
  },
  delivery: {
    role: 'delivery',
    labelAr: 'مندوب توصيل (Delivery)',
    descriptionAr: 'متابعة الشحنات المسندة وتحديث حالات التسليم والتوصيل',
    badgeColor: 'bg-orange-500/20 text-orange-400 border border-orange-500/40',
  },
};
