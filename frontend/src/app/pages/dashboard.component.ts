import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { DashboardStats, Shipment } from '../core/models';
import { StatusBadgeComponent } from '../shared/status-badge.component';

@Component({
  selector: 'lt-dashboard',
  imports: [DecimalPipe, RouterLink, StatusBadgeComponent],
  template: `
    <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
      <h1 class="page-title">Dashboard</h1>
      <div class="ms-auto d-flex gap-2">
        <a routerLink="/app/quotations/new" class="btn btn-sm btn-outline-primary"><i class="bi bi-file-earmark-plus"></i> New Quotation</a>
        <a routerLink="/app/shipments/new" class="btn btn-sm btn-outline-primary"><i class="bi bi-box-seam"></i> New Booking</a>
        <a routerLink="/app/invoices/new" class="btn btn-sm btn-brand"><i class="bi bi-receipt"></i> New Bill</a>
      </div>
    </div>

    @if (s(); as s) {
      <div class="row g-3 mb-3">
        <div class="col-6 col-xl-3"><div class="card p-3 stat">
          <div class="lbl">Revenue this month</div><div class="val">₹{{ s.revenueThisMonth | number: '1.0-0' }}</div>
          <div class="sub">Today ₹{{ s.revenueToday | number: '1.0-0' }}</div></div></div>
        <div class="col-6 col-xl-3"><div class="card p-3 stat">
          <div class="lbl">Outstanding</div><div class="val text-danger">₹{{ s.outstanding | number: '1.0-0' }}</div>
          <div class="sub">{{ s.unpaidInvoices }} unpaid bills</div></div></div>
        <div class="col-6 col-xl-3"><div class="card p-3 stat">
          <div class="lbl">Vehicles in transit</div><div class="val text-success">{{ s.inTransit }}</div>
          <div class="sub">{{ s.activeShipments }} active bookings</div></div></div>
        <div class="col-6 col-xl-3"><div class="card p-3 stat">
          <div class="lbl">Quotations this month</div><div class="val">{{ s.quotationsThisMonth }}</div>
          <div class="sub">{{ s.pendingQuotations }} awaiting reply</div></div></div>
      </div>

      <div class="row g-3">
        <div class="col-lg-5">
          <div class="card h-100">
            <div class="card-header">Revenue - last 6 months</div>
            <div class="card-body">
              <div class="bars">
                @for (m of s.last6Months; track m.month) {
                  <div class="bar-col">
                    <div class="amt">{{ m.amount > 0 ? '₹' + (m.amount / 1000 | number: '1.0-1') + 'k' : '' }}</div>
                    <div class="bar" [style.height.%]="max() ? (m.amount / max()) * 100 : 0"></div>
                    <div class="mon">{{ m.month }}</div>
                  </div>
                }
              </div>
              <div class="small text-muted mt-2">Bookings today: {{ s.bookingsToday }} · Delivered this month: {{ s.deliveredThisMonth }}</div>
            </div>
          </div>
        </div>
        <div class="col-lg-7">
          <div class="card h-100">
            <div class="card-header d-flex">Active shipments <a routerLink="/app/live" class="ms-auto small">Open live map →</a></div>
            <div class="table-responsive">
              <table class="table table-hover mb-0 align-middle">
                <thead><tr><th>Booking</th><th>Client</th><th>Route</th><th>Vehicle</th><th>Status</th></tr></thead>
                <tbody>
                  @for (x of active(); track x.id) {
                    <tr style="cursor:pointer" [routerLink]="['/app/shipments', x.id]">
                      <td class="fw-semibold">{{ x.bookingNumber }}</td>
                      <td>{{ $any(x.client)?.name }}</td>
                      <td class="small">{{ x.fromPlace }} → {{ x.toPlace }}</td>
                      <td>{{ $any(x.vehicle)?.vehicleNumber || '-' }}</td>
                      <td><lt-status [value]="x.status" /></td>
                    </tr>
                  } @empty { <tr><td colspan="5" class="text-center text-muted py-4">No active shipments</td></tr> }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    } @else {
      <div class="text-muted">Loading...</div>
    }
  `,
  styles: `
    .stat .lbl { font-size: .78rem; color: #667085; text-transform: uppercase; letter-spacing: .03em; }
    .stat .val { font-size: 1.6rem; font-weight: 700; }
    .stat .sub { font-size: .8rem; color: #667085; }
    .bars { display: flex; align-items: flex-end; gap: .75rem; height: 200px; }
    .bar-col { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; height: 100%; text-align: center; }
    .bar { background: linear-gradient(180deg, #3b82f6, #1d4ed8); border-radius: .35rem .35rem 0 0; min-height: 2px; }
    .amt { font-size: .7rem; color: #475467; }
    .mon { font-size: .75rem; color: #667085; margin-top: .25rem; }
  `,
})
export class DashboardComponent implements OnInit {
  private api = inject(ApiService);
  s = signal<DashboardStats | null>(null);
  active = signal<Shipment[]>([]);
  max = computed(() => Math.max(0, ...(this.s()?.last6Months.map((m) => m.amount) ?? [0])));

  ngOnInit() {
    this.api.get<DashboardStats>('dashboard').subscribe((s) => this.s.set(s));
    this.api.get<Shipment[]>('shipments').subscribe((l) =>
      this.active.set(l.filter((x) => x.status !== 'DELIVERED' && x.status !== 'CANCELLED').slice(0, 8)));
  }
}
