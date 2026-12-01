import { Component, ElementRef, OnDestroy, OnInit, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import * as L from 'leaflet';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LiveService } from '../../core/live.service';
import { createMap, pinIcon, timeAgo, truckIcon } from '../../core/map';
import { LivePosition, RoutePoint, Shipment, ShipmentEvent, ShipmentStatus, SHIPMENT_FLOW, STATUS_LABEL } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

@Component({
  selector: 'lt-shipment-detail',
  imports: [RouterLink, DatePipe, DecimalPipe, FormsModule, StatusBadgeComponent],
  template: `
    @if (s(); as s) {
      <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
        <a routerLink="/app/shipments" class="btn btn-sm btn-light"><i class="bi bi-arrow-left"></i></a>
        <h1 class="page-title">Booking {{ s.bookingNumber }}</h1>
        <lt-status [value]="s.status" />
        @if (s.tripActive) { <span class="badge bg-success"><i class="bi bi-broadcast"></i> LIVE</span> }
        <div class="ms-auto d-flex flex-wrap gap-2">
          <a class="btn btn-sm btn-outline-primary" [routerLink]="['/app/shipments', s.id, 'edit']"><i class="bi bi-pencil"></i> Edit</a>
          <a class="btn btn-sm btn-brand" routerLink="/app/invoices/new" [queryParams]="{ shipmentId: s.id }"><i class="bi bi-receipt"></i> Raise Bill</a>
          <button class="btn btn-sm btn-outline-danger" (click)="remove()"><i class="bi bi-trash"></i></button>
        </div>
      </div>

      <div class="row g-3">
        <div class="col-xl-8">
          <div class="card mb-3">
            <div class="card-header d-flex align-items-center">
              Live location
              <span class="ms-auto small text-muted">Last update: {{ ago(s.lastLocationAt) }}
                @if (s.currentSpeed) { · {{ s.currentSpeed | number: '1.0-0' }} km/h }</span>
            </div>
            <div #map style="height: 420px"></div>
          </div>

          <div class="card">
            <div class="card-header">Update status</div>
            <div class="card-body">
              <div class="d-flex flex-wrap gap-2 mb-2">
                @for (st of flow; track st) {
                  <button class="btn btn-sm" [class.btn-success]="isDone(st)" [class.btn-outline-secondary]="!isDone(st)"
                          [disabled]="s.status === 'DELIVERED' || s.status === 'CANCELLED'" (click)="setStatus(st)">
                    @if (isDone(st)) { <i class="bi bi-check2"></i> } {{ label[st] }}
                  </button>
                }
                <button class="btn btn-sm btn-outline-danger ms-auto" [disabled]="s.status === 'DELIVERED' || s.status === 'CANCELLED'" (click)="setStatus('CANCELLED')">Cancel booking</button>
              </div>
              <input class="form-control form-control-sm" placeholder="Remarks for the next status update (optional)" [(ngModel)]="remarks">
            </div>
          </div>
        </div>

        <div class="col-xl-4">
          <div class="card mb-3">
            <div class="card-header">Details</div>
            <div class="card-body small">
              <div class="mb-2"><span class="text-muted">Client:</span> <b>{{ $any(s.client)?.name }}</b> {{ $any(s.client)?.phone }}</div>
              <div class="mb-2"><span class="text-muted">Route:</span> {{ s.fromPlace }} → {{ s.toPlace }}</div>
              <div class="mb-2"><span class="text-muted">Material:</span> {{ s.materialDescription }} {{ s.quantity ? '· ' + s.quantity : '' }} {{ s.weight ? '· ' + s.weight : '' }}</div>
              <div class="mb-2"><span class="text-muted">Vehicle:</span> {{ $any(s.vehicle)?.vehicleNumber || 'not assigned' }}</div>
              <div class="mb-2"><span class="text-muted">Driver:</span> {{ $any(s.driver)?.name || 'not assigned' }} {{ $any(s.driver)?.phone }}</div>
              <div class="mb-2"><span class="text-muted">Pickup:</span> {{ s.pickupDate | date: 'dd-MM-yyyy' }}
                · <span class="text-muted">Expected:</span> {{ s.expectedDeliveryDate | date: 'dd-MM-yyyy' }}</div>
              @if (s.quotation) { <div><span class="text-muted">Quotation:</span> {{ $any(s.quotation).quotationNumber }}</div> }
            </div>
          </div>

          <div class="card mb-3">
            <div class="card-header">Tracking links</div>
            <div class="card-body small">
              <div class="fw-semibold">Client tracking (public website)</div>
              <div class="input-group input-group-sm mb-1">
                <input class="form-control" [value]="trackUrl()" readonly>
                <button class="btn btn-outline-secondary" (click)="copy(trackUrl())"><i class="bi bi-clipboard"></i></button>
                <a class="btn btn-outline-secondary" [href]="trackUrl()" target="_blank"><i class="bi bi-box-arrow-up-right"></i></a>
              </div>
              <button class="btn btn-sm btn-outline-success mb-3" (click)="sendClient()"><i class="bi bi-whatsapp"></i> Send to client</button>

              <div class="fw-semibold">Driver GPS link (open on driver's phone)</div>
              <div class="input-group input-group-sm mb-1">
                <input class="form-control" [value]="driverUrl()" readonly>
                <button class="btn btn-outline-secondary" (click)="copy(driverUrl())"><i class="bi bi-clipboard"></i></button>
              </div>
              <button class="btn btn-sm btn-outline-success" (click)="sendDriver()"><i class="bi bi-whatsapp"></i> Send to driver</button>
              <div class="text-muted mt-2">The phone needs HTTPS for GPS (works on localhost for testing).</div>
            </div>
          </div>

          <div class="card mb-3">
            <div class="card-header">Demo simulation</div>
            <div class="card-body small">
              <p class="text-muted mb-2">Moves the vehicle from pickup to drop on the map (no phone needed) - useful to demo live tracking.</p>
              @if (simRunning()) {
                <button class="btn btn-sm btn-warning" (click)="sim(false)"><i class="bi bi-stop-circle"></i> Stop simulation</button>
              } @else {
                <button class="btn btn-sm btn-outline-primary" (click)="sim(true)" [disabled]="s.status === 'DELIVERED' || s.status === 'CANCELLED'"><i class="bi bi-play-circle"></i> Start simulation</button>
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header">Timeline</div>
            <div class="card-body">
              <ul class="timeline">
                @for (e of events(); track e.id) {
                  <li><div class="fw-semibold">{{ label[e.status] }}</div>
                    <div class="small text-muted">{{ e.eventTime | date: 'dd-MM-yyyy hh:mm a' }}</div>
                    @if (e.remarks) { <div class="small">{{ e.remarks }}</div> }</li>
                }
              </ul>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .timeline { list-style: none; padding-left: 1rem; border-left: 2px solid #dbe3ef; margin: 0; }
    .timeline li { position: relative; padding: 0 0 .9rem .6rem; }
    .timeline li::before { content: ''; position: absolute; left: -1.43rem; top: .3rem; width: 12px; height: 12px; border-radius: 50%; background: #1d4ed8; border: 2px solid #fff; box-shadow: 0 0 0 2px #1d4ed8; }
  `,
})
export class ShipmentDetailComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private live = inject(LiveService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private id = +inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  mapEl = viewChild<ElementRef<HTMLDivElement>>('map');

  s = signal<Shipment | null>(null);
  events = signal<ShipmentEvent[]>([]);
  simRunning = signal(false);
  token = signal<string>('');
  remarks = '';
  flow = SHIPMENT_FLOW;
  label = STATUS_LABEL;
  ago = timeAgo;

  private map?: L.Map;
  private truck?: L.Marker;
  private path?: L.Polyline;
  private subs = new Subscription();
  constructor() {
    // Draw the map once the shipment is loaded and the map <div> (inside @if) exists.
    effect(() => {
      const el = this.mapEl()?.nativeElement;
      const s = this.s();
      if (el && s && !this.map) untracked(() => this.initMap(el, s));
    });
  }

  ngOnInit() {
    this.reload();
    this.api.get<{ token: string }>(`shipments/${this.id}/driver-link`).subscribe((l) => this.token.set(l.token));
    this.api.get<{ running: boolean }>(`shipments/${this.id}/simulation`).subscribe((r) => this.simRunning.set(r.running));
    this.subs.add(this.live.watch<LivePosition>('/topic/fleet', this.auth.token).subscribe((p) => {
      if (p.shipmentId !== this.id) return;
      const cur = this.s();
      if (!cur) return;
      const statusChanged = cur.status !== p.status;
      this.s.set({ ...cur, status: p.status, tripActive: p.tripActive, currentLat: p.latitude ?? undefined,
        currentLng: p.longitude ?? undefined, currentSpeed: p.speed ?? undefined, lastLocationAt: p.at ?? undefined });
      if (p.latitude != null && p.longitude != null) {
        this.path?.addLatLng([p.latitude, p.longitude]);
        this.moveTruck(p.latitude, p.longitude, p.tripActive, true);
      }
      if (statusChanged) this.loadEvents();
      if (!p.tripActive) this.simRunning.set(false);
    }));
    // refresh "x seconds ago"
    this.subs.add(interval(15000).subscribe(() => this.s.update((v) => (v ? { ...v } : v))));
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
    this.map?.remove();
  }

  private reload() {
    this.api.get<Shipment>(`shipments/${this.id}`).subscribe((s) => this.s.set(s));
    this.loadEvents();
  }

  private loadEvents() {
    this.api.get<ShipmentEvent[]>(`shipments/${this.id}/events`).subscribe((e) => this.events.set(e));
  }

  private initMap(el: HTMLElement, s: Shipment) {
    this.map = createMap(el);
    const bounds: L.LatLngTuple[] = [];
    if (s.fromLat != null && s.fromLng != null) {
      L.marker([s.fromLat, s.fromLng], { icon: pinIcon('from') }).addTo(this.map).bindTooltip('Pickup: ' + (s.fromPlace ?? ''));
      bounds.push([s.fromLat, s.fromLng]);
    }
    if (s.toLat != null && s.toLng != null) {
      L.marker([s.toLat, s.toLng], { icon: pinIcon('to') }).addTo(this.map).bindTooltip('Drop: ' + (s.toPlace ?? ''));
      bounds.push([s.toLat, s.toLng]);
    }
    this.path = L.polyline([], { color: '#16a34a', weight: 4 }).addTo(this.map);
    this.api.get<RoutePoint[]>(`shipments/${this.id}/route`).subscribe((pts) => {
      this.path?.setLatLngs(pts.map((p) => [p.lat, p.lng] as L.LatLngTuple));
    });
    if (s.currentLat != null && s.currentLng != null) {
      this.moveTruck(s.currentLat, s.currentLng, !!s.tripActive, false);
      bounds.push([s.currentLat, s.currentLng]);
    }
    if (bounds.length) this.map.fitBounds(L.latLngBounds(bounds).pad(0.25), { maxZoom: 13 });
  }

  private moveTruck(lat: number, lng: number, active: boolean, pan: boolean) {
    if (!this.map) return;
    if (!this.truck) this.truck = L.marker([lat, lng], { icon: truckIcon(active), zIndexOffset: 1000 }).addTo(this.map);
    else { this.truck.setLatLng([lat, lng]); this.truck.setIcon(truckIcon(active)); }
    if (pan && !this.map.getBounds().contains([lat, lng])) this.map.panTo([lat, lng]);
  }

  isDone(st: ShipmentStatus) {
    const cur = this.s()?.status;
    if (!cur || cur === 'CANCELLED') return false;
    return this.flow.indexOf(st) <= this.flow.indexOf(cur);
  }

  setStatus(status: ShipmentStatus) {
    if (status === 'CANCELLED' && !confirm('Cancel this booking?')) return;
    this.api.post<Shipment>(`shipments/${this.id}/status`, { status, remarks: this.remarks }).subscribe({
      next: (s) => { this.s.set(s); this.remarks = ''; this.loadEvents(); this.toast.success('Status updated: ' + STATUS_LABEL[status]); },
      error: (e) => this.toast.fail(e),
    });
  }

  sim(start: boolean) {
    this.api.post<{ running: boolean }>(`shipments/${this.id}/simulation/${start ? 'start' : 'stop'}`).subscribe({
      next: (r) => { this.simRunning.set(r.running); if (start) this.reload(); },
      error: (e) => this.toast.fail(e),
    });
  }

  trackUrl() { return `${location.origin}/track/${this.s()?.trackingNumber ?? ''}`; }
  driverUrl() { return `${location.origin}/driver/${this.token()}`; }

  copy(text: string) {
    navigator.clipboard.writeText(text).then(() => this.toast.success('Link copied'));
  }

  private wa(phone: string | undefined, text: string) {
    const p = (phone ?? '').replace(/\D/g, '');
    window.open(`https://wa.me/${p.length === 10 ? '91' + p : p}?text=${encodeURIComponent(text)}`, '_blank');
  }

  sendClient() {
    const s = this.s()!;
    const c = s.client as { name?: string; phone?: string };
    this.wa(c?.phone, `Dear ${c?.name ?? ''}, your shipment ${s.fromPlace} to ${s.toPlace} is booked.\n` +
      `Tracking number: ${s.trackingNumber}\nTrack live: ${this.trackUrl()}`);
  }

  sendDriver() {
    const s = this.s()!;
    const d = s.driver as { name?: string; phone?: string } | null;
    this.wa(d?.phone, `Trip ${s.bookingNumber}: ${s.fromPlace} to ${s.toPlace}.\nOpen this link and press START TRIP:\n${this.driverUrl()}`);
  }

  remove() {
    if (!confirm('Delete this booking permanently?')) return;
    this.api.delete(`shipments/${this.id}`).subscribe({
      next: () => { this.toast.success('Booking deleted'); this.router.navigateByUrl('/app/shipments'); },
      error: (e) => this.toast.fail(e),
    });
  }
}
