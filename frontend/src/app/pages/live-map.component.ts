import { AfterViewInit, Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import * as L from 'leaflet';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { LiveService } from '../core/live.service';
import { createMap, escapeHtml, timeAgo, truckIcon } from '../core/map';
import { LivePosition } from '../core/models';
import { StatusBadgeComponent } from '../shared/status-badge.component';

@Component({
  selector: 'lt-live-map',
  imports: [RouterLink, DecimalPipe, StatusBadgeComponent],
  template: `
    <div class="d-flex align-items-center mb-3">
      <h1 class="page-title"><i class="bi bi-broadcast text-brand"></i> Live Tracking</h1>
      <span class="ms-auto small text-muted">{{ onRoad() }} vehicle(s) sending GPS · updates arrive automatically</span>
    </div>
    <div class="row g-3">
      <div class="col-lg-8"><div class="card overflow-hidden"><div #map style="height: calc(100vh - 170px); min-height: 420px"></div></div></div>
      <div class="col-lg-4">
        <div class="card" style="max-height: calc(100vh - 170px); overflow-y: auto">
          <div class="list-group list-group-flush">
            @for (p of list(); track p.shipmentId) {
              <button class="list-group-item list-group-item-action" (click)="focus(p)">
                <div class="d-flex align-items-center">
                  <i class="bi bi-truck me-2" [class.text-success]="p.tripActive" [class.text-muted]="!p.tripActive"></i>
                  <b>{{ p.vehicleNumber || 'No vehicle' }}</b>
                  <span class="ms-auto"><lt-status [value]="p.status" /></span>
                </div>
                <div class="small">{{ p.bookingNumber }} · {{ p.clientName }}</div>
                <div class="small text-muted">{{ p.fromPlace }} → {{ p.toPlace }}</div>
                <div class="small text-muted">
                  @if (p.latitude != null) { GPS {{ ago(p.at) }} @if (p.speed) { · {{ p.speed | number: '1.0-0' }} km/h } } @else { No GPS yet }
                  · <a [routerLink]="['/app/shipments', p.shipmentId]" (click)="$event.stopPropagation()">open</a>
                </div>
              </button>
            } @empty { <div class="p-4 text-center text-muted">No active shipments</div> }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LiveMapComponent implements AfterViewInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private live = inject(LiveService);
  mapEl = viewChild.required<ElementRef<HTMLDivElement>>('map');
  list = signal<LivePosition[]>([]);
  onRoad = () => this.list().filter((p) => p.tripActive).length;
  ago = timeAgo;

  private map?: L.Map;
  private markers = new Map<number, L.Marker>();
  private subs = new Subscription();
  private fitted = false;

  ngAfterViewInit() {
    this.map = createMap(this.mapEl().nativeElement);
    this.api.get<LivePosition[]>('shipments/live').subscribe((l) => {
      this.list.set(l);
      l.forEach((p) => this.place(p));
      this.fit();
    });
    this.subs.add(this.live.watch<LivePosition>('/topic/fleet', this.auth.token).subscribe((p) => {
      const closed = p.status === 'DELIVERED' || p.status === 'CANCELLED';
      this.list.update((l) => {
        const rest = l.filter((x) => x.shipmentId !== p.shipmentId);
        return closed ? rest : [p, ...rest];
      });
      if (closed) { this.markers.get(p.shipmentId)?.remove(); this.markers.delete(p.shipmentId); }
      else this.place(p);
    }));
    this.subs.add(interval(15000).subscribe(() => this.list.update((l) => [...l])));
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
    this.map?.remove();
  }

  private popup(p: LivePosition) {
    return `<b>${escapeHtml(p.vehicleNumber)}</b><br>${escapeHtml(p.bookingNumber)} · ${escapeHtml(p.clientName)}<br>` +
      `${escapeHtml(p.fromPlace)} → ${escapeHtml(p.toPlace)}<br>Driver: ${escapeHtml(p.driverName) || '-'}`;
  }

  private place(p: LivePosition) {
    if (!this.map || p.latitude == null || p.longitude == null) return;
    const m = this.markers.get(p.shipmentId);
    if (m) {
      m.setLatLng([p.latitude, p.longitude]);
      m.setIcon(truckIcon(p.tripActive));
      m.setPopupContent(this.popup(p));
    } else {
      this.markers.set(p.shipmentId, L.marker([p.latitude, p.longitude], { icon: truckIcon(p.tripActive) })
        .addTo(this.map).bindPopup(this.popup(p)).bindTooltip(p.vehicleNumber ?? p.bookingNumber));
    }
  }

  private fit() {
    if (!this.map || this.fitted) return;
    const pts = this.list().filter((p) => p.latitude != null).map((p) => [p.latitude!, p.longitude!] as L.LatLngTuple);
    if (pts.length) { this.map.fitBounds(L.latLngBounds(pts).pad(0.3), { maxZoom: 12 }); this.fitted = true; }
  }

  focus(p: LivePosition) {
    if (p.latitude == null || p.longitude == null || !this.map) return;
    this.map.setView([p.latitude, p.longitude], 13);
    this.markers.get(p.shipmentId)?.openPopup();
  }
}
