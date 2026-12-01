import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { CompanySettings, Place, Quotation, Shipment, TAX_TYPES, Vehicle, calcTotals } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ClientPickerComponent } from '../../shared/client-picker.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

@Component({
  selector: 'lt-quotation-form',
  imports: [FormsModule, DecimalPipe, RouterLink, ClientPickerComponent, StatusBadgeComponent],
  template: `
    <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
      <a routerLink="/app/quotations" class="btn btn-sm btn-light"><i class="bi bi-arrow-left"></i></a>
      <h1 class="page-title">{{ q.id ? 'Quotation ' + q.quotationNumber : 'New Quotation' }}</h1>
      @if (q.status) { <lt-status [value]="q.status" /> }
      @if (q.id) {
        <div class="ms-auto d-flex gap-2">
          <button class="btn btn-sm btn-outline-secondary" (click)="api.openPdf('quotations/' + q.id + '/pdf')"><i class="bi bi-file-pdf"></i> PDF</button>
          <button class="btn btn-sm btn-outline-primary" (click)="book()" [disabled]="q.status === 'CONVERTED' || q.status === 'REJECTED'"><i class="bi bi-box-seam"></i> Create Booking</button>
          <a class="btn btn-sm btn-outline-primary" routerLink="/app/invoices/new" [queryParams]="{ quotationId: q.id }"><i class="bi bi-receipt"></i> Create Bill</a>
        </div>
      }
    </div>

    <form (ngSubmit)="save()" #f="ngForm">
      <div class="row g-3">
        <div class="col-lg-8">
          <div class="card mb-3">
            <div class="card-header">Client &amp; route</div>
            <div class="card-body row g-3">
              <div class="col-12"><lt-client-picker [(clientId)]="clientId" /></div>
              <div class="col-md-6">
                <label class="form-label">From (place)</label>
                <input class="form-control" name="from" [(ngModel)]="q.fromPlace" list="placeList" placeholder="Pickup place">
              </div>
              <div class="col-md-6">
                <label class="form-label">To (place)</label>
                <input class="form-control" name="to" [(ngModel)]="q.toPlace" list="placeList" placeholder="Drop place">
              </div>
              <datalist id="placeList">@for (p of places(); track p.id) { <option [value]="p.name"></option> }</datalist>
              <div class="col-md-6">
                <label class="form-label">Vehicle type</label>
                <input class="form-control" name="vt" [(ngModel)]="q.vehicleType" list="vtList" placeholder="e.g. Tata 407" (change)="suggestRent()">
                <datalist id="vtList">@for (t of vehicleTypes(); track t) { <option [value]="t"></option> }</datalist>
              </div>
              <div class="col-md-3"><label class="form-label">Date</label><input class="form-control" type="date" name="qd" [(ngModel)]="q.quotationDate"></div>
              <div class="col-md-3"><label class="form-label">Valid until</label><input class="form-control" type="date" name="vu" [(ngModel)]="q.validUntil"></div>
              <div class="col-12">
                <label class="form-label">Material description</label>
                <textarea class="form-control" rows="2" name="md" [(ngModel)]="q.materialDescription" placeholder="e.g. Household goods - 40 boxes"></textarea>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">Charges</div>
            <div class="card-body row g-3">
              <div class="col-md-4"><label class="form-label">Vehicle rent (₹)</label><input class="form-control text-end" type="number" step="any" name="vr" [(ngModel)]="q.vehicleRent"></div>
              <div class="col-md-4"><label class="form-label">Labour charge (₹)</label><input class="form-control text-end" type="number" step="any" name="lc" [(ngModel)]="q.labourCharge"></div>
              <div class="col-md-4"><label class="form-label">Material cost (₹)</label><input class="form-control text-end" type="number" step="any" name="mc" [(ngModel)]="q.materialCost"></div>
              <div class="col-md-8"><label class="form-label">Other charges - description</label><input class="form-control" name="ocl" [(ngModel)]="q.otherChargesLabel" placeholder="e.g. Toll / Permit"></div>
              <div class="col-md-4"><label class="form-label">Other charges (₹)</label><input class="form-control text-end" type="number" step="any" name="oc" [(ngModel)]="q.otherCharges"></div>
              <div class="col-12"><label class="form-label">Notes</label><textarea class="form-control" rows="2" name="notes" [(ngModel)]="q.notes"></textarea></div>
            </div>
          </div>
        </div>

        <div class="col-lg-4">
          <div class="card sticky-top" style="top: 70px">
            <div class="card-header">Summary</div>
            <div class="card-body">
              <div class="row g-2 mb-3">
                <div class="col-6"><label class="form-label">Discount (₹)</label><input class="form-control text-end" type="number" step="any" name="disc" [(ngModel)]="q.discount"></div>
                <div class="col-6"><label class="form-label">GST %</label><input class="form-control text-end" type="number" step="any" name="gst" [(ngModel)]="q.gstPercent"></div>
                <div class="col-12">
                  <select class="form-select form-select-sm" name="tt" [(ngModel)]="q.taxType">
                    @for (t of taxTypes; track t.value) { <option [value]="t.value">{{ t.label }}</option> }
                  </select>
                </div>
              </div>
              @let t = totals();
              <table class="table table-sm mb-0">
                <tr><td>Sub total</td><td class="money">{{ t.subtotal | number: '1.2-2' }}</td></tr>
                @if (q.discount) { <tr><td>Discount</td><td class="money">- {{ q.discount | number: '1.2-2' }}</td></tr> }
                <tr><td>Taxable</td><td class="money">{{ t.taxable | number: '1.2-2' }}</td></tr>
                @if (q.taxType === 'INTRA_STATE') {
                  <tr><td>CGST</td><td class="money">{{ t.cgst | number: '1.2-2' }}</td></tr>
                  <tr><td>SGST</td><td class="money">{{ t.sgst | number: '1.2-2' }}</td></tr>
                } @else if (q.taxType === 'INTER_STATE') {
                  <tr><td>IGST</td><td class="money">{{ t.igst | number: '1.2-2' }}</td></tr>
                }
                <tr><td>Round off</td><td class="money">{{ t.roundOff | number: '1.2-2' }}</td></tr>
                <tr class="fs-5 fw-bold"><td>Total</td><td class="money text-brand">₹{{ t.grandTotal | number: '1.2-2' }}</td></tr>
              </table>
            </div>
            <div class="card-footer bg-white d-grid gap-2">
              <button class="btn btn-brand" [disabled]="saving || !clientId()"><i class="bi bi-save"></i> Save quotation</button>
              <button type="button" class="btn btn-outline-secondary" [disabled]="saving || !clientId()" (click)="save(true)"><i class="bi bi-file-pdf"></i> Save &amp; open PDF</button>
            </div>
          </div>
        </div>
      </div>
    </form>
  `,
})
export class QuotationFormComponent implements OnInit {
  api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  taxTypes = TAX_TYPES;
  clientId = signal<number | null>(null);
  places = signal<Place[]>([]);
  vehicles = signal<Vehicle[]>([]);
  vehicleTypes = signal<string[]>([]);
  saving = false;
  q: Quotation = {
    client: null, vehicleRent: 0, labourCharge: 0, materialCost: 0, otherCharges: 0, discount: 0,
    gstPercent: 18, taxType: 'INTRA_STATE', quotationDate: new Date().toLocaleDateString('en-CA'),
  };

  totals() {
    return calcTotals([this.q.vehicleRent, this.q.labourCharge, this.q.materialCost, this.q.otherCharges],
      this.q.discount, this.q.gstPercent, this.q.taxType);
  }

  ngOnInit() {
    this.api.get<Place[]>('places').subscribe((p) => this.places.set(p));
    this.api.get<Vehicle[]>('vehicles').subscribe((v) => {
      this.vehicles.set(v);
      this.vehicleTypes.set([...new Set(v.map((x) => x.vehicleType).filter((x): x is string => !!x))]);
    });
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.api.get<Quotation>(`quotations/${id}`).subscribe((q) => { this.q = q; this.clientId.set((q.client as { id: number })?.id ?? null); });
    } else {
      this.api.get<CompanySettings>('settings').subscribe((s) => (this.q.gstPercent = s.defaultGstPercent ?? 18));
      this.api.get<{ code: string; defaultAmount: number }[]>('charges').subscribe((c) => {
        const labour = c.find((x) => x.code === 'LABOUR');
        if (labour && !this.q.labourCharge) this.q.labourCharge = labour.defaultAmount;
      });
    }
  }

  suggestRent() {
    const v = this.vehicles().find((x) => x.vehicleType === this.q.vehicleType);
    if (v?.defaultRent && !this.q.vehicleRent) this.q.vehicleRent = v.defaultRent;
  }

  save(openPdf = false) {
    if (!this.clientId()) { this.toast.error('Please select a client'); return; }
    this.saving = true;
    const body = { ...this.q, client: { id: this.clientId() } };
    const req = this.q.id ? this.api.put<Quotation>(`quotations/${this.q.id}`, body) : this.api.post<Quotation>('quotations', body);
    req.subscribe({
      next: (saved) => {
        this.saving = false;
        this.q = saved;
        this.toast.success(`Quotation ${saved.quotationNumber} saved`);
        this.router.navigate(['/app/quotations', saved.id], { replaceUrl: true });
        if (openPdf) this.api.openPdf(`quotations/${saved.id}/pdf`);
      },
      error: (e) => { this.saving = false; this.toast.fail(e); },
    });
  }

  book() {
    this.api.post<Shipment>(`quotations/${this.q.id}/convert-to-shipment`).subscribe({
      next: (s) => { this.toast.success(`Booking ${s.bookingNumber} created`); this.router.navigate(['/app/shipments', s.id, 'edit']); },
      error: (e) => this.toast.fail(e),
    });
  }
}
