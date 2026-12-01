import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { ReportTable } from '../core/models';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'lt-reports',
  imports: [FormsModule, DecimalPipe],
  template: `
    <h1 class="page-title mb-3"><i class="bi bi-bar-chart-line text-brand"></i> Reports</h1>
    <ul class="nav nav-tabs mb-3">
      @for (r of reports; track r.key) {
        <li class="nav-item"><button class="nav-link" [class.active]="type === r.key" (click)="type = r.key; load()">{{ r.label }}</button></li>
      }
    </ul>
    <div class="d-flex flex-wrap gap-2 align-items-end mb-3">
      @if (type !== 'outstanding') {
        <div><label class="form-label">From</label><input class="form-control form-control-sm" type="date" [(ngModel)]="from"></div>
        <div><label class="form-label">To</label><input class="form-control form-control-sm" type="date" [(ngModel)]="to"></div>
        <button class="btn btn-sm btn-brand" (click)="load()">Show</button>
      }
      <button class="btn btn-sm btn-outline-success ms-auto" (click)="excel()"><i class="bi bi-file-earmark-excel"></i> Export Excel</button>
      <button class="btn btn-sm btn-outline-secondary" (click)="print()"><i class="bi bi-printer"></i> Print</button>
    </div>
    @if (table(); as t) {
      <div class="card">
        <div class="card-header">{{ t.title }}</div>
        <div class="table-responsive">
          <table class="table table-sm table-hover mb-0">
            <thead><tr>@for (h of t.headers; track $index) { <th [class.money]="isNum(t.rows[0]?.[$index])">{{ h }}</th> }</tr></thead>
            <tbody>
              @for (r of t.rows; track $index) {
                <tr>@for (c of r; track $index) { <td [class.money]="isNum(c)">{{ isNum(c) ? (+c | number: '1.2-2') : c }}</td> }</tr>
              } @empty { <tr><td [attr.colspan]="t.headers.length" class="text-center text-muted py-4">No data for this period</td></tr> }
            </tbody>
            @if (t.totals && t.rows.length) {
              <tfoot class="fw-bold"><tr>@for (c of t.totals; track $index) { <td [class.money]="isNum(c)">{{ isNum(c) ? (+c | number: '1.2-2') : c }}</td> }</tr></tfoot>
            }
          </table>
        </div>
      </div>
    }
  `,
})
export class ReportsComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  reports = [
    { key: 'sales', label: 'Sales / Bills' },
    { key: 'quotations', label: 'Quotations' },
    { key: 'vehicles', label: 'Vehicle-wise' },
    { key: 'outstanding', label: 'Client Outstanding' },
  ];
  type = 'sales';
  from = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString('en-CA');
  to = new Date().toLocaleDateString('en-CA');
  table = signal<ReportTable | null>(null);

  ngOnInit() { this.load(); }

  load() {
    this.api.get<ReportTable>(`reports/${this.type}`, { from: this.from, to: this.to }).subscribe({
      next: (t) => this.table.set(t),
      error: (e) => this.toast.fail(e),
    });
  }

  excel() { this.api.download(`reports/${this.type}/excel`, `${this.type}-report.xlsx`, { from: this.from, to: this.to }); }
  print() { window.print(); }
  isNum(v: unknown) { return typeof v === 'number'; }
}
