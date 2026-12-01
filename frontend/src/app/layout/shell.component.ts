import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

interface NavItem { path: string; label: string; icon: string; admin?: boolean }

@Component({
  selector: 'lt-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="d-flex">
      <aside class="sidebar no-print" [class.open]="menuOpen()">
        <div class="brand">
          <i class="bi bi-truck-front-fill"></i> LogiTrack
        </div>
        <nav>
          @for (group of groups; track group.title) {
            <div class="group">{{ group.title }}</div>
            @for (item of group.items; track item.path) {
              @if (!item.admin || auth.isAdmin()) {
                <a [routerLink]="item.path" routerLinkActive="active" (click)="menuOpen.set(false)">
                  <i class="bi {{ item.icon }}"></i> {{ item.label }}
                </a>
              }
            }
          }
          <div class="group">Website</div>
          <a href="/" target="_blank"><i class="bi bi-globe2"></i> Public tracking site</a>
        </nav>
      </aside>
      <div class="main flex-grow-1">
        <header class="topbar no-print">
          <button class="btn btn-sm btn-light d-lg-none" (click)="menuOpen.set(!menuOpen())"><i class="bi bi-list"></i></button>
          <div class="ms-auto d-flex align-items-center gap-3">
            <span class="text-muted small"><i class="bi bi-person-circle"></i> {{ auth.session()?.fullName || auth.session()?.username }}
              <span class="badge bg-light text-dark border ms-1">{{ auth.session()?.role }}</span></span>
            <button class="btn btn-sm btn-outline-secondary" (click)="auth.logout()"><i class="bi bi-box-arrow-right"></i> Logout</button>
          </div>
        </header>
        <main class="p-3 p-lg-4">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: `
    .sidebar { width: 240px; min-height: 100vh; background: #0b2a5b; color: #c7d2fe; position: sticky; top: 0; height: 100vh; overflow-y: auto; flex-shrink: 0; }
    .brand { color: #fff; font-weight: 700; font-size: 1.2rem; padding: 1.1rem 1.25rem; border-bottom: 1px solid rgba(255,255,255,.08); }
    .brand i { color: #60a5fa; }
    nav { padding: .5rem 0 2rem; }
    .group { font-size: .7rem; text-transform: uppercase; letter-spacing: .08em; color: #7c8db5; padding: 1rem 1.25rem .35rem; }
    nav a { display: block; color: #dbe4ff; text-decoration: none; padding: .5rem 1.25rem; border-left: 3px solid transparent; }
    nav a i { width: 1.4rem; display: inline-block; }
    nav a:hover { background: rgba(255,255,255,.06); color: #fff; }
    nav a.active { background: rgba(96,165,250,.15); color: #fff; border-left-color: #60a5fa; }
    .topbar { background: #fff; border-bottom: 1px solid #eef0f4; padding: .6rem 1rem; display: flex; align-items: center; position: sticky; top: 0; z-index: 1000; }
    .main { min-width: 0; }
    @media (max-width: 991px) {
      .sidebar { position: fixed; left: -260px; z-index: 1100; transition: left .2s; }
      .sidebar.open { left: 0; }
    }
  `,
})
export class ShellComponent {
  auth = inject(AuthService);
  menuOpen = signal(false);

  groups: { title: string; items: NavItem[] }[] = [
    { title: 'Overview', items: [
      { path: 'dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
      { path: 'live', label: 'Live Tracking', icon: 'bi-broadcast' },
    ] },
    { title: 'Operations', items: [
      { path: 'quotations', label: 'Quotations', icon: 'bi-file-earmark-text' },
      { path: 'shipments', label: 'Bookings / Shipments', icon: 'bi-box-seam' },
      { path: 'invoices', label: 'Billing / Invoices', icon: 'bi-receipt' },
      { path: 'reports', label: 'Reports', icon: 'bi-bar-chart-line' },
    ] },
    { title: 'Masters', items: [
      { path: 'clients', label: 'Clients', icon: 'bi-people' },
      { path: 'vehicles', label: 'Vehicles', icon: 'bi-truck' },
      { path: 'drivers', label: 'Drivers', icon: 'bi-person-badge' },
      { path: 'places', label: 'Locations', icon: 'bi-geo-alt' },
      { path: 'charges', label: 'Charge Rates', icon: 'bi-currency-rupee' },
    ] },
    { title: 'Administration', items: [
      { path: 'users', label: 'Users', icon: 'bi-shield-lock', admin: true },
      { path: 'settings', label: 'Settings', icon: 'bi-gear' },
    ] },
  ];
}
