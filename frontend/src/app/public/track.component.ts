import { Component, ElementRef, OnDestroy, OnInit, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import * as L from 'leaflet';
import { LiveService } from '../core/live.service';
import { createMap, pinIcon, timeAgo, truckIcon } from '../core/map';
import { LivePosition, SHIPMENT_FLOW, STATUS_LABEL, TrackingView } from '../core/models';
import { PublicHeaderComponent } from './public-header.component';

@Component({
  selector: 'lt-track',
  imports: [FormsModule, DatePipe, DecimalPipe, PublicHeaderComponent],
  template: `
    <lt-public-header />
    <div class="container py-4">
      <form class="d-flex gap-2 mb-4" style="max-width: 520px" (ngSubmit)="search()">
        <input class="form-control" name="no" [(ngModel)]="no" placeholder="Enter tracking number" autocomplete="off">
        <button class="btn btn-brand"><i class="bi bi-search"></i> Track</button>
      </form>

      @if (error()) {
        <div class="alert alert-warning"><i class="bi bi-exclamation-triangle"></i> {{ error() }}</div>
      }

      @if (t(); as t) {
        <div class="card mb-3">
          <div class="card-body">
            <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
              <div>
                <div class="small text-muted">Tracking number</div>
                <div class="fs-4 fw-bold">{{ t.trackingNumber }}</div>
              </div>
              <div class="ms-auto text-end">
                <span class="st st-{{ t.status }} fs-6">{{ label[t.status] }}</span>
                @if (t.tripActive) { <div class="small text-success mt-1"><span class="live-dot"></span> Live · updated {{ ago(t.lastLocationAt) }}</div> }
              </div>
            </div>
            @if (t.status !== 'CANCELLED') {
              <div class="steps">
                @for (st of flow; track st; let i = $index) {
                  <div class="step" [class.done]="i <= stepIndex()" [class.current]="i === stepIndex()">
                    <div class="dot">@if (i <= stepIndex()) { <i class="bi bi-check-lg"></i> } @else { {{ i + 1 }} }</div>
                    <div class="lbl">{{ label[st] }}</div>
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <div class="row g-3">
          <div class="col-lg-8">
            <div class="card overflow-hidden">
              <div #map style="height: 460px"></div>
            </div>
          </div>
          <div class="col-lg-4">
            <div class="card mb-3">
              <div class="card-header">Shipment details</div>
              <div class="card-body small">
                <div class="route mb-3">
                  <div><i class="bi bi-geo-alt-fill text-primary"></i> <b>{{ t.fromPlace }}</b></div>
                  <div class="route-line"></div>
                  <div><i class="bi bi-geo-alt-fill text-danger"></i> <b>{{ t.toPlace }}</b></div>
                </div>
                @if (t.clientName) { <div class="mb-1"><span class="text-muted">Consignor:</span> {{ t.clientName }}</div> }
                @if (t.materialDescription) { <div class="mb-1"><span class="text-muted">Material:</span> {{ t.materialDescription }} {{ t.quantity ? '(' + t.quantity + ')' : '' }}</div> }
                <div class="mb-1"><span class="text-muted">Vehicle:</span> {{ t.vehicleNumber || '-' }} {{ t.vehicleType ? '· ' + t.vehicleType : '' }}</div>
                <div class="mb-1"><span class="text-muted">Driver:</span> {{ t.driverName || '-' }}
                  @if (t.driverPhone) { · <a [href]="'tel:' + t.driverPhone">{{ t.driverPhone }}</a> }</div>
                <div class="mb-1"><span class="text-muted">Pickup date:</span> {{ t.pickupDate | date: 'dd MMM yyyy' }}</div>
                @if (t.expectedDeliveryDate) { <div class="mb-1"><span class="text-muted">Expected delivery:</span> {{ t.expectedDeliveryDate | date: 'dd MMM yyyy' }}</div> }
                @if (t.currentSpeed && t.tripActive) { <div class="mb-1"><span class="text-muted">Speed:</span> {{ t.currentSpeed | number: '1.0-0' }} km/h</div> }
              </div>
            </div>
            <div class="card">
              <div class="card-header">History</div>
              <div class="card-body">
                <ul class="timeline">
                  @for (e of t.events.slice().reverse(); track $index) {
                    <li><div class="fw-semibold">{{ label[e.status] }}</div>
                      <div class="small text-muted">{{ e.eventTime | date: 'dd MMM yyyy, hh:mm a' }}</div>
                      @if (e.remarks && e.remarks !== label[e.status]) { <div class="small">{{ e.remarks }}</div> }</li>
                  }
                </ul>
              </div>
            </div>
          </div>
        </div>
      } @else if (!error() && no) {
        <div class="text-muted">Loading...</div>
      }
    </div>
  `,
  styles: `
    .steps { display: flex; justify-content: space-between; position: relative; }
    .steps::before { content: ''; position: absolute; top: 16px; left: 6%; right: 6%; height: 3px; background: #e5e7eb; }
    .step { text-align: center; flex: 1; position: relative; z-index: 1; }
    .dot { width: 34px; height: 34px; border-radius: 50%; margin: 0 auto; background: #e5e7eb; color: #6b7280; display: flex; align-items: center; justify-content: center; font-weight: 600; border: 3px solid #fff; }
    .step.done .dot { background: #16a34a; color: #fff; }
    .step.current .dot { box-shadow: 0 0 0 4px rgba(22,163,74,.25); }
    .lbl { font-size: .75rem; margin-top: .3rem; color: #475467; }
    .live-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #16a34a; animation: blink 1.2s infinite; }
    @keyframes blink { 50% { opacity: .2; } }
    .route-line { border-left: 2px dashed #94a3b8; height: 18px; margin: 2px 0 2px 6px; }
    .timeline { list-style: none; padding-left: 1rem; border-left: 2px solid #dbe3ef; margin: 0; }
    .timeline li { position: relative; padding: 0 0 .9rem .6rem; }
    .timeline li::before { content: ''; position: absolute; left: -1.43rem; top: .3rem; width: 12px; height: 12px; border-radius: 50%; background: #1d4ed8; border: 2px solid #fff; box-shadow: 0 0 0 2px #1d4ed8; }
    @media (max-width: 576px) { .lbl { font-size: .6rem; } .dot { width: 26px; height: 26px; font-size: .7rem; } .steps::before { top: 12px; } }
  `,
})
export class TrackComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private live = inject(LiveService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  mapEl = viewChild<ElementRef<HTMLDivElement>>('map');

  no = '';
  t = signal<TrackingView | null>(null);
  error = signal<string | null>(null);
  stepIndex = signal(0);
  flow = SHIPMENT_FLOW;
  label = STATUS_LABEL;
  ago = timeAgo;

  private map?: L.Map;
  private truck?: L.Marker;
  private path?: L.Polyline;
  private liveSub?: Subscription;
  private timer?: Subscription;

  constructor() {
    // Draw the map as soon as both the tracking data and the map <div> (inside @if) exist.
    effect(() => {
      const el = this.mapEl()?.nativeElement;
      const t = this.t();
      if (el && t && !this.map) untracked(() => this.drawMap(el, t));
    });
  }

  ngOnInit() {
    this.route.paramMap.subscribe((p) => {
      const n = p.get('trackingNumber');
      if (n) { this.no = n.toUpperCase(); this.load(true); }
    });
    // keep the "updated x ago" text and history fresh
    this.timer = interval(30000).subscribe(() => { if (this.t()) this.load(false); });
  }

  ngOnDestroy() {
    this.liveSub?.unsubscribe();
    this.timer?.unsubscribe();
    this.map?.remove();
  }

  search() {
    const v = this.no.trim().toUpperCase();
    if (v) this.router.navigate(['/track', v]);
  }

  private load(fresh: boolean) {
    this.error.set(null);
    this.http.get<TrackingView>(`/api/public/track/${encodeURIComponent(this.no)}`).subscribe({
      next: (t) => {
        if (fresh) {
          // a new tracking number: the effect in the constructor draws a fresh map
          this.map?.remove();
          this.map = undefined;
          this.truck = undefined;
        }
        this.t.set(t);
        this.stepIndex.set(Math.max(0, SHIPMENT_FLOW.indexOf(t.status)));
        if (fresh) {
          this.liveSub?.unsubscribe();
          this.liveSub = this.live.watch<LivePosition>(`/topic/track/${t.trackingNumber}`).subscribe((p) => this.onLive(p));
        }
      },
      error: (e) => {
        this.t.set(null);
        this.error.set(e.status === 404 ? 'No shipment found with this tracking number. Please check and try again.'
          : 'Could not load tracking details. Please try again in a moment.');
      },
    });
  }

  private drawMap(el: HTMLElement, t: TrackingView) {
    this.map = createMap(el);
    const bounds: L.LatLngTuple[] = [];
    if (t.fromLat != null && t.fromLng != null) {
      L.marker([t.fromLat, t.fromLng], { icon: pinIcon('from') }).addTo(this.map).bindTooltip('From: ' + (t.fromPlace ?? ''));
      bounds.push([t.fromLat, t.fromLng]);
    }
    if (t.toLat != null && t.toLng != null) {
      L.marker([t.toLat, t.toLng], { icon: pinIcon('to') }).addTo(this.map).bindTooltip('To: ' + (t.toPlace ?? ''));
      bounds.push([t.toLat, t.toLng]);
    }
    this.path = L.polyline(t.route.map((p) => [p.lat, p.lng] as L.LatLngTuple), { color: '#16a34a', weight: 4 }).addTo(this.map);
    if (t.currentLat != null && t.currentLng != null) {
      this.truck = L.marker([t.currentLat, t.currentLng], { icon: truckIcon(t.tripActive), zIndexOffset: 1000 })
        .addTo(this.map).bindTooltip(t.vehicleNumber ?? 'Vehicle');
      bounds.push([t.currentLat, t.currentLng]);
    }
    if (bounds.length) this.map.fitBounds(L.latLngBounds(bounds).pad(0.25), { maxZoom: 13 });
  }

  private onLive(p: LivePosition) {
    const cur = this.t();
    if (!cur) return;
    const statusChanged = cur.status !== p.status;
    this.t.set({ ...cur, status: p.status, tripActive: p.tripActive, currentLat: p.latitude ?? cur.currentLat,
      currentLng: p.longitude ?? cur.currentLng, currentSpeed: p.speed ?? undefined, lastLocationAt: p.at ?? cur.lastLocationAt });
    this.stepIndex.set(Math.max(0, SHIPMENT_FLOW.indexOf(p.status)));
    if (this.map && p.latitude != null && p.longitude != null) {
      this.path?.addLatLng([p.latitude, p.longitude]);
      if (!this.truck) this.truck = L.marker([p.latitude, p.longitude], { icon: truckIcon(p.tripActive), zIndexOffset: 1000 }).addTo(this.map);
      else { this.truck.setLatLng([p.latitude, p.longitude]); this.truck.setIcon(truckIcon(p.tripActive)); }
      if (!this.map.getBounds().contains([p.latitude, p.longitude])) this.map.panTo([p.latitude, p.longitude]);
    }
    if (statusChanged) this.load(false);
  }
}
