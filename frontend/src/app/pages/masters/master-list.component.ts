import { Component, ElementRef, OnDestroy, OnInit, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import * as L from 'leaflet';
import { ApiService } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';
import { createMap, pinIcon } from '../../core/map';
import { FieldDef, MasterConfig } from './master-configs';

type Row = Record<string, unknown> & { id?: number };

@Component({
  selector: 'lt-master-list',
  imports: [FormsModule, DecimalPipe],
  template: `
    <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
      <h1 class="page-title"><i class="bi {{ cfg.icon }} text-brand"></i> {{ cfg.title }}</h1>
      <input class="form-control form-control-sm ms-auto" style="max-width: 260px" placeholder="Search..." [(ngModel)]="search">
      <button class="btn btn-brand btn-sm" (click)="open()"><i class="bi bi-plus-lg"></i> Add</button>
    </div>

    <div class="card">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead><tr>
            @for (c of cfg.columns; track c.key) { <th [class.money]="c.money">{{ c.label }}</th> }
            <th class="text-end">Actions</th>
          </tr></thead>
          <tbody>
            @for (r of visibleRows; track r.id) {
              <tr>
                @for (c of cfg.columns; track c.key) {
                  <td [class.money]="c.money">
                    @if (c.bool) {
                      <i class="bi" [class.bi-check-circle-fill]="value(r, c.key)" [class.text-success]="value(r, c.key)"
                         [class.bi-x-circle]="!value(r, c.key)" [class.text-muted]="!value(r, c.key)"></i>
                    } @else if (c.money) { {{ $any(value(r, c.key)) | number: '1.2-2' }} }
                    @else { {{ value(r, c.key) }} }
                  </td>
                }
                <td class="text-end text-nowrap">
                  <button class="btn btn-sm btn-outline-primary me-1" (click)="open(r)"><i class="bi bi-pencil"></i></button>
                  <button class="btn btn-sm btn-outline-danger" (click)="remove(r)"><i class="bi bi-trash"></i></button>
                </td>
              </tr>
            } @empty {
              <tr><td [attr.colspan]="cfg.columns.length + 1" class="text-center text-muted py-4">
                {{ loading() ? 'Loading...' : 'No records yet. Click "Add" to create one.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (editing) {
      <div class="lt-backdrop" (click)="close()">
        <form class="lt-modal" (click)="$event.stopPropagation()" (ngSubmit)="save()" #f="ngForm">
          <div class="lt-modal-header">
            <h5 class="m-0">{{ editing.id ? 'Edit' : 'Add' }} {{ cfg.title }}</h5>
            <button type="button" class="btn-close" (click)="close()"></button>
          </div>
          <div class="lt-modal-body">
            <div class="row g-3">
              @for (fd of cfg.fields; track fd.key) {
                <div [class]="'col-md-' + (fd.col || 6)">
                  @switch (fd.type || 'text') {
                    @case ('checkbox') {
                      <div class="form-check mt-4">
                        <input class="form-check-input" type="checkbox" [id]="fd.key" [name]="fd.key" [(ngModel)]="editing[fd.key]">
                        <label class="form-check-label" [for]="fd.key">{{ fd.label }}</label>
                      </div>
                    }
                    @case ('textarea') {
                      <label class="form-label">{{ fd.label }}</label>
                      <textarea class="form-control" rows="2" [name]="fd.key" [(ngModel)]="editing[fd.key]"></textarea>
                    }
                    @case ('select') {
                      <label class="form-label">{{ fd.label }}</label>
                      <select class="form-select" [name]="fd.key" [(ngModel)]="editing[fd.key]">
                        @for (o of fd.options; track o.value) { <option [value]="o.value">{{ o.label }}</option> }
                      </select>
                    }
                    @case ('ref') {
                      <label class="form-label">{{ fd.label }}</label>
                      <select class="form-select" [name]="fd.key" [(ngModel)]="refIds[fd.key]">
                        <option [ngValue]="null">-- none --</option>
                        @for (o of refOptions()[fd.key] || []; track o['id']) {
                          <option [ngValue]="o['id']">{{ o[fd.refLabel || 'name'] }}</option>
                        }
                      </select>
                    }
                    @default {
                      <label class="form-label">{{ fd.label }} @if (fd.required) { <span class="text-danger">*</span> }</label>
                      <input class="form-control" [type]="fd.type === 'number' ? 'number' : fd.type === 'password' ? 'password' : 'text'"
                             [step]="fd.type === 'number' ? 'any' : null"
                             [name]="fd.key" [(ngModel)]="editing[fd.key]" [required]="!!fd.required"
                             (ngModelChange)="fd.key === 'latitude' || fd.key === 'longitude' ? syncMarker() : null">
                    }
                  }
                  @if (fd.hint) { <div class="form-text">{{ fd.hint }}</div> }
                </div>
              }
              @if (cfg.mapPick) {
                <div class="col-12">
                  <div class="form-text mb-1"><i class="bi bi-hand-index"></i> Click on the map to set the latitude / longitude.</div>
                  <div #pickMap style="height: 280px; border-radius: .5rem"></div>
                </div>
              }
            </div>
          </div>
          <div class="lt-modal-footer">
            <button type="button" class="btn btn-light" (click)="close()">Cancel</button>
            <button class="btn btn-brand" [disabled]="f.invalid || saving">Save</button>
          </div>
        </form>
      </div>
    }
  `,
})
export class MasterListComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  cfg: MasterConfig = inject(ActivatedRoute).snapshot.data['config'];

  rows = signal<Row[]>([]);
  loading = signal(true);
  search = '';
  editing: Row | null = null;
  refIds: Record<string, number | null> = {};
  refOptions = signal<Record<string, Row[]>>({});
  saving = false;

  pickMapEl = viewChild<ElementRef<HTMLDivElement>>('pickMap');
  private map?: L.Map;
  private marker?: L.Marker;

  ngOnInit() {
    this.load();
    for (const fd of this.cfg.fields.filter((f) => f.type === 'ref')) {
      this.api.get<Row[]>(fd.refEndpoint!).subscribe((list) => this.refOptions.update((o) => ({ ...o, [fd.key]: list })));
    }
  }

  ngOnDestroy() {
    this.map?.remove();
  }

  load() {
    this.loading.set(true);
    this.api.get<Row[]>(this.cfg.endpoint).subscribe({
      next: (r) => { this.rows.set(r); this.loading.set(false); },
      error: (e) => { this.loading.set(false); this.toast.fail(e); },
    });
  }

  get visibleRows(): Row[] {
    return this.rows().filter((r) => this.matches(r));
  }

  matches(r: Row): boolean {
    const q = this.search.trim().toLowerCase();
    if (!q) return true;
    return this.cfg.columns.some((c) => String(this.value(r, c.key) ?? '').toLowerCase().includes(q));
  }

  value(r: Row, key: string): unknown {
    return key.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Row)[k] : undefined), r);
  }

  open(r?: Row) {
    this.editing = r ? { ...r, password: '' } : { ...this.cfg.defaults };
    this.refIds = {};
    for (const fd of this.cfg.fields.filter((f: FieldDef) => f.type === 'ref')) {
      const v = this.editing[fd.key] as Row | null | undefined;
      this.refIds[fd.key] = v?.id ?? null;
    }
    if (this.cfg.mapPick) setTimeout(() => this.initMap());
  }

  close() {
    this.map?.remove();
    this.map = undefined;
    this.marker = undefined;
    this.editing = null;
  }

  private initMap() {
    const el = this.pickMapEl()?.nativeElement;
    if (!el || !this.editing) return;
    this.map = createMap(el);
    this.syncMarker(true);
    this.map.on('click', (ev: L.LeafletMouseEvent) => {
      if (!this.editing) return;
      this.editing['latitude'] = +ev.latlng.lat.toFixed(6);
      this.editing['longitude'] = +ev.latlng.lng.toFixed(6);
      this.syncMarker();
    });
  }

  syncMarker(fit = false) {
    if (!this.map || !this.editing) return;
    const lat = Number(this.editing['latitude']), lng = Number(this.editing['longitude']);
    if (!isFinite(lat) || !isFinite(lng) || (!lat && !lng)) return;
    if (!this.marker) this.marker = L.marker([lat, lng], { icon: pinIcon('to') }).addTo(this.map);
    else this.marker.setLatLng([lat, lng]);
    if (fit) this.map.setView([lat, lng], 12);
  }

  save() {
    if (!this.editing) return;
    const body: Row = { ...this.editing };
    for (const key of Object.keys(this.refIds)) body[key] = this.refIds[key] ? { id: this.refIds[key] } : null;
    this.saving = true;
    const req = body.id ? this.api.put<Row>(`${this.cfg.endpoint}/${body.id}`, body) : this.api.post<Row>(this.cfg.endpoint, body);
    req.subscribe({
      next: () => { this.saving = false; this.toast.success('Saved'); this.close(); this.load(); },
      error: (e) => { this.saving = false; this.toast.fail(e); },
    });
  }

  remove(r: Row) {
    if (!confirm('Delete this record?')) return;
    this.api.delete(`${this.cfg.endpoint}/${r.id}`).subscribe({
      next: () => { this.toast.success('Deleted'); this.load(); },
      error: (e) => this.toast.fail(e, 'Cannot delete - it may be used in bookings or bills'),
    });
  }
}
