import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Client, Invoice } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

@Component({
  selector: 'lt-invoice-list',
  imports: [RouterLink, DecimalPipe, DatePipe, FormsModule, StatusBadgeComponent],
  template: `
    <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
      <h1 class="page-title"><i class="bi bi-receipt text-brand"></i> Billing / Invoices</h1>
      <select class="form-select form-select-sm ms-auto" style="max-width: 170px" [(ngModel)]="pay">
        <option value="">All</option><option value="UNPAID">Unpaid</option><option value="PARTIAL">Partially paid</option><option value="PAID">Paid</option>
      </select>
      <input class="form-control form-control-sm" style="max-width: 220px" placeholder="Search..." [(ngModel)]="search">
      <a routerLink="new" class="btn btn-brand btn-sm"><i class="bi bi-plus-lg"></i> New Bill</a>
    </div>
    <div class="card">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead><tr><th>Invoice No</th><th>Date</th><th>Client</th><th>Route</th><th class="money">Total</th><th class="money">Balance</th><th>Payment</th><th class="text-end">Actions</th></tr></thead>
          <tbody>
            @for (i of visible; track i.id) {
              <tr [class.text-decoration-line-through]="i.cancelled" [class.text-muted]="i.cancelled">
                <td><a [routerLink]="[i.id]" class="fw-semibold">{{ i.invoiceNumber }}</a></td>
                <td>{{ i.invoiceDate | date: 'dd-MM-yyyy' }}</td>
                <td>{{ client(i).name }}</td>
                <td class="small">{{ i.fromPlace }} → {{ i.toPlace }}</td>
                <td class="money">₹{{ i.grandTotal | number: '1.2-2' }}</td>
                <td class="money">₹{{ i.balanceAmount | number: '1.2-2' }}</td>
                <td>@if (i.cancelled) { <span class="st st-CANCELLED">Cancelled</span> } @else { <lt-status [value]="i.paymentStatus" /> }</td>
                <td class="text-end text-nowrap">
                  <button class="btn btn-sm btn-outline-secondary me-1" title="PDF" (click)="api.openPdf('invoices/' + i.id + '/pdf')"><i class="bi bi-file-pdf"></i></button>
                  <a class="btn btn-sm btn-outline-primary me-1" [routerLink]="[i.id]" title="Open / payments"><i class="bi bi-pencil"></i></a>
                  @if (!i.cancelled) {
                    <button class="btn btn-sm btn-outline-warning me-1" title="Cancel bill" (click)="cancel(i)"><i class="bi bi-slash-circle"></i></button>
                  }
                  <button class="btn btn-sm btn-outline-danger" title="Delete" (click)="remove(i)"><i class="bi bi-trash"></i></button>
                </td>
              </tr>
            } @empty { <tr><td colspan="8" class="text-center text-muted py-4">No bills yet</td></tr> }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class InvoiceListComponent implements OnInit {
  api = inject(ApiService);
  private toast = inject(ToastService);
  list = signal<Invoice[]>([]);
  search = '';
  pay = '';

  ngOnInit() { this.load(); }
  load() { this.api.get<Invoice[]>('invoices').subscribe((l) => this.list.set(l)); }
  client(i: Invoice): Client { return (i.client as Client) ?? { name: '' }; }

  get visible() {
    const s = this.search.toLowerCase();
    return this.list().filter((i) => (!this.pay || (!i.cancelled && i.paymentStatus === this.pay)) &&
      (!s || [i.invoiceNumber, this.client(i).name, i.fromPlace, i.toPlace, i.vehicleNumber].some((v) => (v ?? '').toLowerCase().includes(s))));
  }

  cancel(i: Invoice) {
    if (!confirm(`Cancel bill ${i.invoiceNumber}? It will be excluded from reports.`)) return;
    this.api.post(`invoices/${i.id}/cancel`).subscribe({ next: () => { this.toast.success('Bill cancelled'); this.load(); }, error: (e) => this.toast.fail(e) });
  }

  remove(i: Invoice) {
    if (!confirm(`Delete bill ${i.invoiceNumber}?`)) return;
    this.api.delete(`invoices/${i.id}`).subscribe({ next: () => { this.toast.success('Deleted'); this.load(); }, error: (e) => this.toast.fail(e) });
  }
}
