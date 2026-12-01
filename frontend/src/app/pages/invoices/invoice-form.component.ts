import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Invoice, Payment, PaymentMode, Shipment, TAX_TYPES, calcTotals } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ClientPickerComponent } from '../../shared/client-picker.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

interface ChargeField { key: keyof Invoice; label: string; icon: string }

@Component({
  selector: 'lt-invoice-form',
  imports: [FormsModule, DecimalPipe, DatePipe, RouterLink, ClientPickerComponent, StatusBadgeComponent],
  template: `
    <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
      <a routerLink="/app/invoices" class="btn btn-sm btn-light"><i class="bi bi-arrow-left"></i></a>
      <h1 class="page-title">{{ inv.id ? 'Bill ' + inv.invoiceNumber : 'New Bill' }}</h1>
      @if (inv.id) {
        @if (inv.cancelled) { <span class="st st-CANCELLED">Cancelled</span> } @else { <lt-status [value]="inv.paymentStatus" /> }
        <div class="ms-auto d-flex gap-2">
          <button class="btn btn-sm btn-outline-secondary" (click)="api.openPdf('invoices/' + inv.id + '/pdf')"><i class="bi bi-file-pdf"></i> PDF / Print</button>
          <button class="btn btn-sm btn-outline-success" (click)="whatsapp()"><i class="bi bi-whatsapp"></i> WhatsApp</button>
        </div>
      }
    </div>

    <form (ngSubmit)="save()">
      <fieldset [disabled]="inv.cancelled">
      <div class="row g-3">
        <div class="col-xl-8">
          <div class="card mb-3">
            <div class="card-header d-flex align-items-center">
              Bill details
              @if (!inv.id) {
                <select class="form-select form-select-sm ms-auto" style="max-width: 300px" [ngModel]="null" name="fromBooking" (ngModelChange)="loadFromShipment($event)">
                  <option [ngValue]="null">Fill from a booking...</option>
                  @for (s of shipments(); track s.id) {
                    <option [ngValue]="s.id">{{ s.bookingNumber }} · {{ $any(s.client)?.name }} · {{ s.fromPlace }} → {{ s.toPlace }}</option>
                  }
                </select>
              }
            </div>
            <div class="card-body row g-3">
              <div class="col-md-8"><lt-client-picker [(clientId)]="clientId" /></div>
              <div class="col-md-2"><label class="form-label">Bill date</label><input class="form-control" type="date" name="d" [(ngModel)]="inv.invoiceDate"></div>
              <div class="col-md-2"><label class="form-label">Due date</label><input class="form-control" type="date" name="dd" [(ngModel)]="inv.dueDate"></div>
              <div class="col-md-4"><label class="form-label">From</label><input class="form-control" name="from" [(ngModel)]="inv.fromPlace"></div>
              <div class="col-md-4"><label class="form-label">To</label><input class="form-control" name="to" [(ngModel)]="inv.toPlace"></div>
              <div class="col-md-4"><label class="form-label">Vehicle No</label><input class="form-control" name="veh" [(ngModel)]="inv.vehicleNumber"></div>
              <div class="col-md-6"><label class="form-label">Material</label><input class="form-control" name="mat" [(ngModel)]="inv.materialDescription"></div>
              <div class="col-md-3"><label class="form-label">Quantity</label><input class="form-control" name="qty" [(ngModel)]="inv.quantity"></div>
              <div class="col-md-3"><label class="form-label">Weight</label><input class="form-control" name="wt" [(ngModel)]="inv.weight"></div>
              @if (bookingNo()) {
                <div class="col-12 small text-muted"><i class="bi bi-link-45deg"></i> Linked to booking {{ bookingNo() }}</div>
              }
            </div>
          </div>

          <div class="card mb-3">
            <div class="card-header">Charges</div>
            <div class="card-body">
              <div class="row g-3">
                @for (c of charges; track c.key) {
                  <div class="col-sm-6 col-md-4">
                    <label class="form-label"><i class="bi {{ c.icon }}"></i> {{ c.label }}</label>
                    <div class="input-group"><span class="input-group-text">₹</span>
                      <input class="form-control text-end" type="number" step="any" [name]="c.key" [(ngModel)]="$any(inv)[c.key]"></div>
                  </div>
                }
                <div class="col-sm-6 col-md-4">
                  <label class="form-label">Other charges - description</label>
                  <input class="form-control" name="ocl" [(ngModel)]="inv.otherChargesLabel" placeholder="e.g. Toll">
                </div>
                <div class="col-sm-6 col-md-4">
                  <label class="form-label">Other charges</label>
                  <div class="input-group"><span class="input-group-text">₹</span>
                    <input class="form-control text-end" type="number" step="any" name="oc" [(ngModel)]="inv.otherCharges"></div>
                </div>
                <div class="col-12"><label class="form-label">Notes</label><textarea class="form-control" rows="2" name="notes" [(ngModel)]="inv.notes"></textarea></div>
              </div>
            </div>
          </div>
        </div>

        <div class="col-xl-4">
          <div class="card mb-3">
            <div class="card-header">Total</div>
            <div class="card-body">
              <div class="row g-2 mb-3">
                <div class="col-6"><label class="form-label">Discount (₹)</label><input class="form-control text-end" type="number" step="any" name="disc" [(ngModel)]="inv.discount"></div>
                <div class="col-6"><label class="form-label">GST %</label><input class="form-control text-end" type="number" step="any" name="gst" [(ngModel)]="inv.gstPercent"></div>
                <div class="col-12">
                  <select class="form-select form-select-sm" name="tt" [(ngModel)]="inv.taxType">
                    @for (t of taxTypes; track t.value) { <option [value]="t.value">{{ t.label }}</option> }
                  </select>
                </div>
              </div>
              @let t = totals();
              <table class="table table-sm mb-0">
                <tr><td>Sub total</td><td class="money">{{ t.subtotal | number: '1.2-2' }}</td></tr>
                @if (inv.discount) { <tr><td>Discount</td><td class="money">- {{ inv.discount | number: '1.2-2' }}</td></tr> }
                <tr><td>Taxable</td><td class="money">{{ t.taxable | number: '1.2-2' }}</td></tr>
                @if (inv.taxType === 'INTRA_STATE') {
                  <tr><td>CGST {{ inv.gstPercent / 2 }}%</td><td class="money">{{ t.cgst | number: '1.2-2' }}</td></tr>
                  <tr><td>SGST {{ inv.gstPercent / 2 }}%</td><td class="money">{{ t.sgst | number: '1.2-2' }}</td></tr>
                } @else if (inv.taxType === 'INTER_STATE') {
                  <tr><td>IGST {{ inv.gstPercent }}%</td><td class="money">{{ t.igst | number: '1.2-2' }}</td></tr>
                }
                <tr><td>Round off</td><td class="money">{{ t.roundOff | number: '1.2-2' }}</td></tr>
                <tr class="fs-5 fw-bold"><td>Grand total</td><td class="money text-brand">₹{{ t.grandTotal | number: '1.2-2' }}</td></tr>
                @if (inv.id) {
                  <tr><td>Paid</td><td class="money text-success">₹{{ inv.paidAmount | number: '1.2-2' }}</td></tr>
                  <tr class="fw-semibold"><td>Balance</td><td class="money text-danger">₹{{ inv.balanceAmount | number: '1.2-2' }}</td></tr>
                }
              </table>
            </div>
            @if (!inv.cancelled) {
              <div class="card-footer bg-white d-grid gap-2">
                <button class="btn btn-brand" [disabled]="saving || !clientId()"><i class="bi bi-save"></i> {{ inv.id ? 'Update bill' : 'Raise bill' }}</button>
                <button type="button" class="btn btn-outline-secondary" [disabled]="saving || !clientId()" (click)="save(true)"><i class="bi bi-printer"></i> Save &amp; print</button>
              </div>
            }
          </div>
        </div>
      </div>
      </fieldset>
    </form>

    @if (inv.id) {
      <div class="card mt-1">
        <div class="card-header">Payments received</div>
        <div class="card-body">
          @if (!inv.cancelled && (inv.balanceAmount ?? 0) > 0) {
            <form class="row g-2 align-items-end mb-3" (ngSubmit)="addPayment()">
              <div class="col-md-2"><label class="form-label">Date</label><input class="form-control form-control-sm" type="date" name="pd" [(ngModel)]="pay.paymentDate"></div>
              <div class="col-md-2"><label class="form-label">Amount</label><input class="form-control form-control-sm text-end" type="number" step="any" name="pa" [(ngModel)]="pay.amount" required></div>
              <div class="col-md-2"><label class="form-label">Mode</label>
                <select class="form-select form-select-sm" name="pm" [(ngModel)]="pay.mode">
                  @for (m of modes; track m) { <option [value]="m">{{ m.replace('_', ' ') }}</option> }
                </select></div>
              <div class="col-md-3"><label class="form-label">Reference (UTR / cheque no)</label><input class="form-control form-control-sm" name="pr" [(ngModel)]="pay.reference"></div>
              <div class="col-md-2"><label class="form-label">Remarks</label><input class="form-control form-control-sm" name="prm" [(ngModel)]="pay.remarks"></div>
              <div class="col-md-1 d-grid"><button class="btn btn-sm btn-success" [disabled]="!pay.amount">Add</button></div>
            </form>
          }
          <table class="table table-sm align-middle mb-0">
            <thead><tr><th>Date</th><th>Mode</th><th>Reference</th><th>Remarks</th><th class="money">Amount</th><th></th></tr></thead>
            <tbody>
              @for (p of payments(); track p.id) {
                <tr>
                  <td>{{ p.paymentDate | date: 'dd-MM-yyyy' }}</td><td>{{ p.mode }}</td><td>{{ p.reference }}</td><td>{{ p.remarks }}</td>
                  <td class="money">₹{{ p.amount | number: '1.2-2' }}</td>
                  <td class="text-end"><button class="btn btn-sm btn-link text-danger" (click)="deletePayment(p)"><i class="bi bi-trash"></i></button></td>
                </tr>
              } @empty { <tr><td colspan="6" class="text-muted text-center">No payments yet</td></tr> }
            </tbody>
          </table>
        </div>
      </div>
    }
  `,
})
export class InvoiceFormComponent implements OnInit {
  api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  taxTypes = TAX_TYPES;
  modes: PaymentMode[] = ['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD'];
  charges: ChargeField[] = [
    { key: 'packingCharge', label: 'Packing charge', icon: 'bi-box2' },
    { key: 'loadingCharge', label: 'Loading charge', icon: 'bi-box-arrow-in-down' },
    { key: 'unloadingCharge', label: 'Unloading charge', icon: 'bi-box-arrow-up' },
    { key: 'transportCharge', label: 'Transport charge', icon: 'bi-truck' },
    { key: 'trackingCharge', label: 'Tracking charge', icon: 'bi-broadcast' },
    { key: 'labourCharge', label: 'Labour charge', icon: 'bi-people' },
    { key: 'materialCost', label: 'Material cost', icon: 'bi-bag' },
  ];
  clientId = signal<number | null>(null);
  shipments = signal<Shipment[]>([]);
  payments = signal<Payment[]>([]);
  bookingNo = signal<string | null>(null);
  saving = false;
  inv: Invoice = this.blank();
  pay = this.blankPayment();

  private blank(): Invoice {
    return {
      client: null, packingCharge: 0, loadingCharge: 0, unloadingCharge: 0, transportCharge: 0, trackingCharge: 0,
      labourCharge: 0, materialCost: 0, otherCharges: 0, discount: 0, gstPercent: 18, taxType: 'INTRA_STATE',
    };
  }

  private blankPayment() {
    return { paymentDate: new Date().toLocaleDateString('en-CA'), amount: null as number | null, mode: 'UPI' as PaymentMode, reference: '', remarks: '' };
  }

  totals() {
    const i = this.inv;
    return calcTotals([i.packingCharge, i.loadingCharge, i.unloadingCharge, i.transportCharge, i.trackingCharge,
      i.labourCharge, i.materialCost, i.otherCharges], i.discount, i.gstPercent, i.taxType);
  }

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    const qp = this.route.snapshot.queryParamMap;
    if (id) {
      this.api.get<Invoice>(`invoices/${id}`).subscribe((i) => this.apply(i));
      this.loadPayments(+id);
      return;
    }
    this.api.get<Shipment[]>('shipments').subscribe((l) => this.shipments.set(l.filter((s) => s.status !== 'CANCELLED')));
    if (qp.get('shipmentId')) this.loadFromShipment(+qp.get('shipmentId')!);
    else if (qp.get('quotationId')) this.api.get<Invoice>(`quotations/${qp.get('quotationId')}/invoice-template`).subscribe((i) => this.apply(i));
    else this.api.get<Invoice>('invoices/template').subscribe((i) => this.apply(i));
  }

  private apply(i: Invoice) {
    this.inv = i;
    this.clientId.set((i.client as { id: number } | null)?.id ?? null);
    this.bookingNo.set((i.shipment as Shipment | null)?.bookingNumber ?? null);
  }

  loadFromShipment(id: number | null) {
    if (!id) return;
    this.api.get<Invoice>(`shipments/${id}/invoice-template`).subscribe({
      next: (i) => { this.apply(i); this.toast.info('Filled from booking - check the amounts'); },
      error: (e) => this.toast.fail(e),
    });
  }

  private loadPayments(id: number) {
    this.api.get<Payment[]>(`invoices/${id}/payments`).subscribe((p) => this.payments.set(p));
  }

  save(print = false) {
    if (!this.clientId()) { this.toast.error('Please select a client'); return; }
    this.saving = true;
    const body: Invoice = {
      ...this.inv,
      client: { id: this.clientId()! },
      shipment: this.inv.shipment?.id ? { id: this.inv.shipment.id } : null,
      quotation: this.inv.quotation?.id ? { id: this.inv.quotation.id } : null,
    };
    const req = this.inv.id ? this.api.put<Invoice>(`invoices/${this.inv.id}`, body) : this.api.post<Invoice>('invoices', body);
    req.subscribe({
      next: (saved) => {
        this.saving = false;
        this.apply(saved);
        this.toast.success(`Bill ${saved.invoiceNumber} saved`);
        this.router.navigate(['/app/invoices', saved.id], { replaceUrl: true });
        this.loadPayments(saved.id!);
        if (print) this.api.openPdf(`invoices/${saved.id}/pdf`);
      },
      error: (e) => { this.saving = false; this.toast.fail(e); },
    });
  }

  addPayment() {
    this.api.post<Invoice>(`invoices/${this.inv.id}/payments`, this.pay).subscribe({
      next: (i) => { this.apply(i); this.loadPayments(i.id!); this.pay = this.blankPayment(); this.toast.success('Payment recorded'); },
      error: (e) => this.toast.fail(e),
    });
  }

  deletePayment(p: Payment) {
    if (!confirm('Delete this payment entry?')) return;
    this.api.delete(`invoices/${this.inv.id}/payments/${p.id}`).subscribe({
      next: () => { this.api.get<Invoice>(`invoices/${this.inv.id}`).subscribe((i) => this.apply(i)); this.loadPayments(this.inv.id!); },
      error: (e) => this.toast.fail(e),
    });
  }

  whatsapp() {
    const c = this.inv.client as { name?: string; phone?: string } | null;
    const phone = (c?.phone ?? '').replace(/\D/g, '');
    const text = encodeURIComponent(`Dear ${c?.name ?? ''},\nBill ${this.inv.invoiceNumber}\nRoute: ${this.inv.fromPlace} to ${this.inv.toPlace}\n` +
      `Amount: Rs. ${this.inv.grandTotal}\nBalance due: Rs. ${this.inv.balanceAmount}\nThank you.`);
    window.open(`https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${text}`, '_blank');
  }
}
