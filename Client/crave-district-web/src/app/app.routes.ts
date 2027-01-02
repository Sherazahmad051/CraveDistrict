import { Route, Routes } from '@angular/router';
import { adminGuard, kitchenGuard, staffGuard } from './core/guards/auth.guard';
import { ROLE_GROUPS, roleGuard } from './core/guards/role.guard';
import { permissionGuard, type Permission } from './core/guards/permission.guard';
import type { LayoutArea, NavLink } from './shared/utilities/navigation';

const TITLE = 'Crave District';

const screen = (
  path: string,
  title: string,
  loadComponent: Route['loadComponent'],
  canActivate?: Route['canActivate'],
): Route => ({ path, title: `${title} | ${TITLE}`, canActivate, loadComponent });

const area = (
  path: string,
  name: LayoutArea,
  loadComponent: Route['loadComponent'],
  links: [string, string][],
  children: Routes,
): Route => ({
  path,
  data: { area: name, links: links.map(([label, linkPath]): NavLink => ({ label, path: linkPath })) },
  loadComponent,
  children,
});

const POS_ACCESS: Route['canActivate'] = [staffGuard, roleGuard(ROLE_GROUPS.pos, '/pos/login')];
const KITCHEN_ACCESS: Route['canActivate'] = [kitchenGuard, roleGuard(ROLE_GROUPS.kitchen, '/kitchen/login')];

const adminScreen = (
  path: string,
  title: string,
  loadComponent: Route['loadComponent'],
  permission: Permission,
  fallback = '/admin/products',
): Route => screen(path, title, loadComponent, [
  adminGuard,
  roleGuard(ROLE_GROUPS.admin, '/admin/login'),
  permissionGuard(permission, fallback),
]);

export const routes: Routes = [
  // Outside every layout, so navigation is never printed.
  { path: 'print/:kind/:number', title: 'Print', canActivate: [staffGuard],
    loadComponent: () => import('./features/billing/printing/print-slip').then(m => m.PrintSlip) },

  // Signed-in staff self-service screen (opened from the session menu in every layout header).
  screen('account/password', 'Change Password',
    () => import('./features/authentication/change-password/change-password').then(m => m.ChangePassword),
    [staffGuard]),

  area('pos', 'pos',
    () => import('./layouts/pos-layout/pos-layout').then(m => m.PosLayout),
    [['Dashboard', '/pos/dashboard'], ['Billing', '/pos/billing'], ['Orders', '/pos/orders']],
    [
      { path: '', pathMatch: 'full', redirectTo: 'billing' },
      screen('login', 'Staff Login', () => import('./features/authentication/login/login').then(m => m.Login)),
      screen('dashboard', 'Dashboard', () => import('./features/pos/dashboard/pos-dashboard').then(m => m.PosDashboard), POS_ACCESS),
      screen('billing', 'Billing', () => import('./features/pos/terminal/pos-billing').then(m => m.PosBilling), POS_ACCESS),
      screen('orders', 'Orders', () => import('./features/pos/order-history/pos-orders').then(m => m.PosOrders), POS_ACCESS),
    ]),

  area('kitchen', 'kitchen',
    () => import('./layouts/kitchen-layout/kitchen-layout').then(m => m.KitchenLayout),
    [['Orders', '/kitchen/orders']],
    [
      { path: '', pathMatch: 'full', redirectTo: 'orders' },
      { ...screen('login', 'Kitchen Login', () => import('./features/authentication/login/login').then(m => m.Login)), data: { next: '/kitchen/orders' } },
      screen('orders', 'Kitchen Orders', () => import('./features/kitchen/order-board/order-board').then(m => m.OrderBoard), KITCHEN_ACCESS),
    ]),

  area('admin', 'admin',
    () => import('./layouts/admin-layout/admin-layout').then(m => m.AdminLayout),
    ['dashboard', 'products', 'categories', 'orders', 'customers', 'discounts', 'inventory', 'reports', 'users', 'settings']
      .map((page): [string, string] => [page[0].toUpperCase() + page.slice(1), `/admin/${page}`]),
    [
      { path: '', pathMatch: 'full', redirectTo: 'products' },
      { ...screen('login', 'Admin Login', () => import('./features/authentication/login/login').then(m => m.Login)), data: { next: '/admin/products' } },
      adminScreen('products', 'Products', () => import('./features/admin/products/admin-products').then(m => m.AdminProducts), 'catalog.manage'),
      adminScreen('categories', 'Categories', () => import('./features/admin/categories/admin-categories').then(m => m.AdminCategories), 'catalog.manage'),
      adminScreen('users', 'Users', () => import('./features/admin/users/admin-users').then(m => m.AdminUsers), 'users.manage'),
      adminScreen('inventory', 'Inventory', () => import('./features/admin/inventory/admin-inventory').then(m => m.AdminInventory), 'inventory.manage'),
      adminScreen('dashboard', 'Dashboard', () => import('./features/admin/dashboard/admin-dashboard').then(m => m.AdminDashboard), 'reports.view'),
      adminScreen('reports', 'Reports', () => import('./features/admin/reports/admin-reports').then(m => m.AdminReports), 'reports.view'),
      adminScreen('orders', 'Orders', () => import('./features/admin/orders/admin-orders').then(m => m.AdminOrders), 'admin.access'),
      adminScreen('customers', 'Customers', () => import('./features/admin/customers/admin-customers').then(m => m.AdminCustomers), 'admin.access'),
      adminScreen('discounts', 'Discounts', () => import('./features/admin/discounts/admin-discounts').then(m => m.AdminDiscounts), 'admin.access'),
      adminScreen('settings', 'Settings', () => import('./features/admin/settings/admin-settings').then(m => m.AdminSettings), 'settings.manage'),
    ]),

  area('', 'public',
    () => import('./layouts/public-layout/public-layout').then(m => m.PublicLayout),
    [['Home', '/'], ['Menu', '/menu'], ['Cart', '/cart']],
    [
      screen('', 'Home', () => import('./features/storefront/home/home').then(m => m.Home)),
      screen('menu', 'Menu', () => import('./features/storefront/menu/menu').then(m => m.Menu)),
      screen('menu/:category', 'Menu', () => import('./features/storefront/menu/menu').then(m => m.Menu)),
      screen('product/:slug', 'Product', () => import('./features/storefront/product-details/product-details').then(m => m.ProductPage)),
      screen('cart', 'Cart', () => import('./features/storefront/cart/cart-page').then(m => m.CartPage)),
      screen('checkout', 'Checkout', () => import('./features/storefront/checkout/checkout').then(m => m.Checkout)),
      screen('track/:orderNumber', 'Track Order', () => import('./features/storefront/order-tracking/order-tracking').then(m => m.Track)),
      screen('about', 'About', () => import('./features/storefront/about/about').then(m => m.About)),
      screen('**', 'Page Not Found', () => import('./features/storefront/not-found/not-found').then(m => m.NotFound)),
    ]),
];
