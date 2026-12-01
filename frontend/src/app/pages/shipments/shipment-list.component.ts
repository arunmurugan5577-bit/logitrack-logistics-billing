import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Shipment, ShipmentStatus, STATUS_LABEL } from '../../core/models';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

@Component({
  selector: 'lt-shipment-list',
  imports: [RouterLink, DatePipe, FormsModule, StatusBadgeComponent],
  template: `
    <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
      <h1 class="page-title"><i class="bi bi-box-seam text-brand"></i> Bookings / Shipments</h1>
      <select class="form-select form-select-sm ms-auto" style="max-width: 170px" [(ngModel)]="status">
        <option value="">All statuses</option>
        @for (s of statuses; track s) { <option [value]="s">{{ label[s] }}</option> }
      </select>
      <input class="form-control form-control-sm" style="max-width: 220px" placeholder="Search..." [(ngModel)]="search">
      <a routerLink="new" class="btn btn-brand btn-sm"><i class="bi bi-plus-lg"></i> New Booking</a>
    </div>
    <div class="card">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead><tr><th>Booking</th><th>Tracking No</th><th>Pickup</th><th>Client</th><th>Route</th><th>Vehicle / Driver</th><th>Status</th><th></th></tr></thead>
          <tbody>
            @for (s of visible; track s.id) {
              <tr>
                <td><a [routerLink]="[s.id]" class="fw-semibold">{{ s.bookingNumber }}</a></td>
                <td><code>{{ s.trackingNumber }}</code></td>
                <td>{{ s.pickupDate | date: 'dd-MM-yyyy' }}</td>
                <td>{{ $any(s.client)?.name }}</td>
                <td class="small">{{ s.fromPlace }} → {{ s.toPlace }}</td>
                <td class="small">{{ $any(s.vehicle)?.vehicleNumber || '-' }}<br><span class="text-muted">{{ $any(s.driver)?.name }}</span></td>
                <td><lt-status [value]="s.status" />
                  @if (s.tripActive) { <i class="bi bi-broadcast text-success ms-1" title="Live GPS on"></i> }</td>
                <td class="text-end"><a class="btn btn-sm btn-outline-primary" [routerLink]="[s.id]">Open</a></td>
              </tr>
            } @empty { <tr><td colspan="8" class="text-center text-muted py-4">No bookings</td></tr> }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class ShipmentListComponent implements OnInit {
  private api = inject(ApiService);
  list = signal<Shipment[]>([]);
  search = '';
  status = '';
  label = STATUS_LABEL;
  statuses: ShipmentStatus[] = ['BOOKED', 'PACKED', 'LOADED', 'IN_TRANSIT', 'UNLOADED', 'DELIVERED', 'CANCELLED'];

  ngOnInit() { this.api.get<Shipment[]>('shipments').subscribe((l) => this.list.set(l)); }

  get visible() {
    const q = this.search.toLowerCase();
    return this.list().filter((s) => (!this.status || s.status === this.status) && (!q ||
      [s.bookingNumber, s.trackingNumber, (s.client as { name?: string })?.name, s.fromPlace, s.toPlace,
        (s.vehicle as { vehicleNumber?: string })?.vehicleNumber].some((v) => (v ?? '').toLowerCase().includes(q))));
  }
}
