import { Component, OnInit, computed, inject, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { Client } from '../core/models';
import { ToastService } from '../core/toast.service';

/** Select an existing client, or add a new one (name + address) without leaving the screen. */
@Component({
  selector: 'lt-client-picker',
  imports: [FormsModule],
  template: `
    @if (!adding()) {
      <label class="form-label">Client <span class="text-danger">*</span></label>
      <div class="input-group">
        <select class="form-select" [ngModel]="clientId()" (ngModelChange)="clientId.set($event)" [disabled]="disabled()">
          <option [ngValue]="null">-- select client --</option>
          @for (c of clients(); track c.id) { <option [ngValue]="c.id">{{ c.name }}{{ c.city ? ' - ' + c.city : '' }}</option> }
        </select>
        @if (!disabled()) {
          <button type="button" class="btn btn-outline-primary" (click)="startAdd()"><i class="bi bi-person-plus"></i> New</button>
        }
      </div>
      @if (selected(); as c) {
        <div class="small text-muted mt-1">
          <i class="bi bi-geo-alt"></i> {{ c.address }}{{ c.city ? ', ' + c.city : '' }}
          @if (c.phone) { · <i class="bi bi-telephone"></i> {{ c.phone }} }
          @if (c.gstin) { · GSTIN {{ c.gstin }} }
        </div>
      }
    } @else {
      <div class="border rounded p-2 bg-light">
        <div class="fw-semibold small mb-2">New client</div>
        <div class="row g-2">
          <div class="col-md-6"><input class="form-control form-control-sm" placeholder="Client name *" [(ngModel)]="draft.name" name="ncName"></div>
          <div class="col-md-6"><input class="form-control form-control-sm" placeholder="Phone / WhatsApp" [(ngModel)]="draft.phone" name="ncPhone"></div>
          <div class="col-12"><input class="form-control form-control-sm" placeholder="Address" [(ngModel)]="draft.address" name="ncAddr"></div>
          <div class="col-md-6"><input class="form-control form-control-sm" placeholder="City" [(ngModel)]="draft.city" name="ncCity"></div>
          <div class="col-md-6"><input class="form-control form-control-sm" placeholder="GSTIN (optional)" [(ngModel)]="draft.gstin" name="ncGst"></div>
        </div>
        <div class="mt-2 text-end">
          <button type="button" class="btn btn-sm btn-light me-1" (click)="adding.set(false)">Cancel</button>
          <button type="button" class="btn btn-sm btn-brand" (click)="saveNew()" [disabled]="!draft.name">Add client</button>
        </div>
      </div>
    }
  `,
})
export class ClientPickerComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  clientId = model<number | null>(null);
  disabled = model(false);
  clients = signal<Client[]>([]);
  adding = signal(false);
  draft: Client = { name: '' };
  selected = computed(() => this.clients().find((c) => c.id === this.clientId()) ?? null);

  ngOnInit() {
    this.api.get<Client[]>('clients').subscribe((l) => this.clients.set(l));
  }

  startAdd() {
    this.draft = { name: '', active: true, state: 'Tamil Nadu' };
    this.adding.set(true);
  }

  saveNew() {
    this.api.post<Client>('clients', this.draft).subscribe({
      next: (c) => {
        this.clients.update((l) => [c, ...l]);
        this.clientId.set(c.id!);
        this.adding.set(false);
        this.toast.success('Client added');
      },
      error: (e) => this.toast.fail(e),
    });
  }
}
