import { Routes } from '@angular/router';
import { authGuard, adminGuard } from './core/auth.guard';
import { MASTERS } from './pages/masters/master-configs';

export const routes: Routes = [
  // ---------- Public website ----------
  { path: '', loadComponent: () => import('./public/home.component').then((m) => m.HomeComponent) },
  { path: 'track', loadComponent: () => import('./public/track.component').then((m) => m.TrackComponent) },
  { path: 'track/:trackingNumber', loadComponent: () => import('./public/track.component').then((m) => m.TrackComponent) },
  { path: 'driver/:token', loadComponent: () => import('./public/driver.component').then((m) => m.DriverComponent) },
  { path: 'login', loadComponent: () => import('./pages/login.component').then((m) => m.LoginComponent) },

  // ---------- Office / admin application ----------
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard.component').then((m) => m.DashboardComponent) },

      { path: 'quotations', loadComponent: () => import('./pages/quotations/quotation-list.component').then((m) => m.QuotationListComponent) },
      { path: 'quotations/new', loadComponent: () => import('./pages/quotations/quotation-form.component').then((m) => m.QuotationFormComponent) },
      { path: 'quotations/:id', loadComponent: () => import('./pages/quotations/quotation-form.component').then((m) => m.QuotationFormComponent) },

      { path: 'shipments', loadComponent: () => import('./pages/shipments/shipment-list.component').then((m) => m.ShipmentListComponent) },
      { path: 'shipments/new', loadComponent: () => import('./pages/shipments/shipment-form.component').then((m) => m.ShipmentFormComponent) },
      { path: 'shipments/:id/edit', loadComponent: () => import('./pages/shipments/shipment-form.component').then((m) => m.ShipmentFormComponent) },
      { path: 'shipments/:id', loadComponent: () => import('./pages/shipments/shipment-detail.component').then((m) => m.ShipmentDetailComponent) },

      { path: 'invoices', loadComponent: () => import('./pages/invoices/invoice-list.component').then((m) => m.InvoiceListComponent) },
      { path: 'invoices/new', loadComponent: () => import('./pages/invoices/invoice-form.component').then((m) => m.InvoiceFormComponent) },
      { path: 'invoices/:id', loadComponent: () => import('./pages/invoices/invoice-form.component').then((m) => m.InvoiceFormComponent) },

      { path: 'live', loadComponent: () => import('./pages/live-map.component').then((m) => m.LiveMapComponent) },
      { path: 'reports', loadComponent: () => import('./pages/reports.component').then((m) => m.ReportsComponent) },

      ...MASTERS.map((cfg) => ({
        path: cfg.path,
        canActivate: cfg.adminOnly ? [adminGuard] : [],
        data: { config: cfg },
        loadComponent: () => import('./pages/masters/master-list.component').then((m) => m.MasterListComponent),
      })),
      { path: 'settings', loadComponent: () => import('./pages/settings.component').then((m) => m.SettingsComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
