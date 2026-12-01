import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Client, Quotation, QuotationStatus, Shipment } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

@Component({
  selector: 'lt-quotation-list',
  imports: [RouterLink, DecimalPipe, DatePipe, FormsModule, StatusBadgeComponent],
  template: `
    <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
      <h1 class="page-title"><i class="bi bi-file-earmark-text text-brand"></i> Quotations</h1>
      <select class="form-select form-select-sm ms-auto" style="max-width: 170px" [(ngModel)]="status">
        <option value="">All statuses</option>
        @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
      </select>
      <input class="form-control form-control-sm" style="max-width: 220px" placeholder="Search..." [(ngModel)]="search">
      <a routerLink="new" class="btn btn-brand btn-sm"><i class="bi bi-plus-lg"></i> New Quotation</a>
    </div>
    <div class="card">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead><tr><th>No</th><th>Date</th><th>Client</th><th>Route</th><th class="money">Amount</th><th>Status</th><th class="text-end">Actions</th></tr></thead>
          <tbody>
            @for (q of visible; track q.id) {
              <tr>
                <td><a [routerLink]="[q.id]" class="fw-semibold">{{ q.quotationNumber }}</a></td>
                <td>{{ q.quotationDate | date: 'dd-MM-yyyy' }}</td>
                <td>{{ client(q).name }}</td>
                <td class="small">{{ q.fromPlace }} → {{ q.toPlace }}</td>
                <td class="money">₹{{ q.grandTotal | number: '1.2-2' }}</td>
                <td><lt-status [value]="q.status" /></td>
                <td class="text-end text-nowrap">
                  <button class="btn btn-sm btn-outline-secondary me-1" title="PDF" (click)="api.openPdf('quotations/' + q.id + '/pdf')"><i class="bi bi-file-pdf"></i></button>
                  <button class="btn btn-sm btn-outline-success me-1" title="Share on WhatsApp" (click)="whatsapp(q)"><i class="bi bi-whatsapp"></i></button>
                  <div class="btn-group">
                    <button class="btn btn-sm btn-outline-primary dropdown-toggle" (click)="menu = menu === q.id ? null : q.id!">More</button>
                    @if (menu === q.id) {
                      <div class="dropdown-menu show" style="right:0; left:auto">
                        <a class="dropdown-item" [routerLink]="[q.id]"><i class="bi bi-pencil"></i> Edit</a>
                        <button class="dropdown-item" (click)="setStatus(q, 'SENT')"><i class="bi bi-send"></i> Mark as Sent</button>
                        <button class="dropdown-item" (click)="setStatus(q, 'ACCEPTED')"><i class="bi bi-check2-circle"></i> Mark as Accepted</button>
                        <button class="dropdown-item" (click)="setStatus(q, 'REJECTED')"><i class="bi bi-x-circle"></i> Mark as Rejected</button>
                        <div class="dropdown-divider"></div>
                        <button class="dropdown-item" (click)="book(q)" [disabled]="q.status === 'CONVERTED' || q.status === 'REJECTED'"><i class="bi bi-box-seam"></i> Create Booking</button>
                        <a class="dropdown-item" routerLink="/app/invoices/new" [queryParams]="{ quotationId: q.id }"><i class="bi bi-receipt"></i> Create Bill</a>
                        <div class="dropdown-divider"></div>
                        <button class="dropdown-item text-danger" (click)="remove(q)"><i class="bi bi-trash"></i> Delete</button>
                      </div>
                    }
                  </div>
                </td>
              </tr>
            } @empty { <tr><td colspan="7" class="text-center text-muted py-4">No quotations</td></tr> }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class QuotationListComponent implements OnInit {
  api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  list = signal<Quotation[]>([]);
  search = '';
  status = '';
  menu: number | null = null;
  statuses: QuotationStatus[] = ['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'CONVERTED'];

  ngOnInit() { this.load(); }

  load() { this.api.get<Quotation[]>('quotations').subscribe((l) => this.list.set(l)); }

  client(q: Quotation): Client { return (q.client as Client) ?? { name: '' }; }

  get visible() {
    const s = this.search.toLowerCase();
    return this.list().filter((q) => (!this.status || q.status === this.status) &&
      (!s || [q.quotationNumber, this.client(q).name, q.fromPlace, q.toPlace].some((v) => (v ?? '').toLowerCase().includes(s))));
  }

  setStatus(q: Quotation, status: QuotationStatus) {
    this.menu = null;
    this.api.patch<Quotation>(`quotations/${q.id}/status`, { status }).subscribe({
      next: () => { this.toast.success('Status updated'); this.load(); },
      error: (e) => this.toast.fail(e),
    });
  }

  book(q: Quotation) {
    this.menu = null;
    this.api.post<Shipment>(`quotations/${q.id}/convert-to-shipment`).subscribe({
      next: (s) => { this.toast.success(`Booking ${s.bookingNumber} created`); this.router.navigate(['/app/shipments', s.id, 'edit']); },
      error: (e) => this.toast.fail(e),
    });
  }

  whatsapp(q: Quotation) {
    const c = this.client(q);
    const text = encodeURIComponent(`Dear ${c.name},\nQuotation ${q.quotationNumber}\nRoute: ${q.fromPlace} to ${q.toPlace}\nAmount: Rs. ${q.grandTotal}\nThank you.`);
    const phone = (c.phone ?? '').replace(/\D/g, '');
    window.open(`https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${text}`, '_blank');
  }

  remove(q: Quotation) {
    this.menu = null;
    if (!confirm(`Delete quotation ${q.quotationNumber}?`)) return;
    this.api.delete(`quotations/${q.id}`).subscribe({
      next: () => { this.toast.success('Deleted'); this.load(); },
      error: (e) => this.toast.fail(e, 'Cannot delete - it is linked to a booking or bill'),
    });
  }
}
