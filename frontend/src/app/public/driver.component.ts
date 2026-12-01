import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { DriverTripView, ShipmentStatus, STATUS_LABEL } from '../core/models';
import { timeAgo } from '../core/map';

/**
 * Mobile page for the driver. Opened from the link sent on WhatsApp.
 * Sends the phone GPS position to the server every ~10 seconds while the trip is running.
 */
@Component({
  selector: 'lt-driver',
  imports: [DecimalPipe],
  template: `
    <div class="drv">
      <div class="top"><i class="bi bi-truck-front-fill"></i> Driver Trip</div>
      @if (error()) { <div class="alert alert-danger m-3">{{ error() }}</div> }
      @if (trip(); as t) {
        <div class="p-3">
          <div class="card p-3 mb-3">
            <div class="small text-muted">Booking</div>
            <div class="fs-5 fw-bold">{{ t.bookingNumber }}</div>
            <div class="mt-2"><i class="bi bi-geo-alt-fill text-primary"></i> {{ t.fromPlace }}</div>
            <div><i class="bi bi-geo-alt-fill text-danger"></i> {{ t.toPlace }}</div>
            <div class="small mt-2 text-muted">{{ t.vehicleNumber }} · {{ t.driverName }}</div>
            <div class="small text-muted">{{ t.materialDescription }} {{ t.quantity ? '· ' + t.quantity : '' }}</div>
            @if (t.clientPhone) { <a class="small" [href]="'tel:' + t.clientPhone"><i class="bi bi-telephone"></i> Call client ({{ t.clientName }})</a> }
            <div class="mt-2"><span class="st st-{{ t.status }}">{{ label[t.status] }}</span></div>
          </div>

          @if (t.status === 'DELIVERED' || t.status === 'CANCELLED') {
            <div class="alert alert-success text-center">This trip is closed. Thank you!</div>
          } @else {
            @if (!sending()) {
              <button class="btn btn-success btn-lg w-100 py-3 mb-3 fw-bold" (click)="start()"><i class="bi bi-play-fill"></i> START TRIP</button>
            } @else {
              <div class="card p-3 mb-3 text-center border-success">
                <div class="text-success fw-bold"><span class="live-dot"></span> Sharing live location</div>
                <div class="small text-muted">Last sent: {{ ago(lastSent()) }} @if (accuracy()) { · ±{{ accuracy() | number: '1.0-0' }} m }</div>
                <div class="small text-muted">Keep this page open. Do not lock the phone if possible.</div>
              </div>
              <button class="btn btn-outline-secondary w-100 mb-3" (click)="stop()"><i class="bi bi-pause-fill"></i> Pause sharing</button>
            }
            <div class="small text-muted mb-1">Update status</div>
            <div class="d-grid gap-2">
              @for (st of actions; track st) {
                <button class="btn btn-outline-primary" (click)="setStatus(st)">{{ label[st] }}</button>
              }
            </div>
          }
          @if (gpsError()) { <div class="alert alert-warning mt-3 small">{{ gpsError() }}</div> }
        </div>
      }
    </div>
  `,
  styles: `
    .drv { max-width: 480px; margin: 0 auto; min-height: 100vh; background: #f4f6fb; }
    .top { background: #0b2a5b; color: #fff; padding: 1rem; font-weight: 700; font-size: 1.1rem; }
    .live-dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #16a34a; animation: blink 1.2s infinite; }
    @keyframes blink { 50% { opacity: .2; } }
  `,
})
export class DriverComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private token = inject(ActivatedRoute).snapshot.paramMap.get('token')!;
  trip = signal<DriverTripView | null>(null);
  error = signal<string | null>(null);
  gpsError = signal<string | null>(null);
  sending = signal(false);
  lastSent = signal<string | null>(null);
  accuracy = signal<number | null>(null);
  label = STATUS_LABEL;
  ago = timeAgo;
  actions: ShipmentStatus[] = ['PACKED', 'LOADED', 'UNLOADED', 'DELIVERED'];

  private watchId: number | null = null;
  private lastPost = 0;
  private wakeLock: { release: () => Promise<void> } | null = null;
  private tick?: ReturnType<typeof setInterval>;

  private get base() { return `/api/driver/${this.token}`; }

  ngOnInit() {
    this.http.get<DriverTripView>(this.base).subscribe({
      next: (t) => { this.trip.set(t); if (t.tripActive && t.status !== 'DELIVERED') this.beginWatch(); },
      error: () => this.error.set('Invalid or expired trip link. Please contact the office.'),
    });
    this.tick = setInterval(() => this.lastSent.update((v) => v), 5000);
  }

  ngOnDestroy() {
    this.endWatch();
    if (this.tick) clearInterval(this.tick);
  }

  start() {
    this.http.post<DriverTripView>(`${this.base}/start`, {}).subscribe({
      next: (t) => { this.trip.set(t); this.beginWatch(); },
      error: (e) => this.error.set(e?.error?.message ?? 'Could not start the trip'),
    });
  }

  stop() {
    this.endWatch();
    this.http.post<DriverTripView>(`${this.base}/stop`, {}).subscribe((t) => this.trip.set(t));
  }

  setStatus(status: ShipmentStatus) {
    if (status === 'DELIVERED' && !confirm('Mark this trip as DELIVERED? GPS sharing will stop.')) return;
    const send = (lat?: number, lng?: number) =>
      this.http.post<DriverTripView>(`${this.base}/status`, { status, latitude: lat, longitude: lng }).subscribe({
        next: (t) => { this.trip.set(t); if (status === 'DELIVERED' || status === 'UNLOADED') this.endWatch(); },
        error: (e) => this.error.set(e?.error?.message ?? 'Could not update status'),
      });
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition((p) => send(p.coords.latitude, p.coords.longitude), () => send(), { timeout: 5000 });
    } else send();
  }

  private beginWatch() {
    if (!('geolocation' in navigator)) { this.gpsError.set('This phone/browser does not support GPS location.'); return; }
    if (!window.isSecureContext) { this.gpsError.set('GPS needs a secure (https://) link. Please ask the office for the https link.'); return; }
    this.endWatch();
    this.sending.set(true);
    this.requestWakeLock();
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        this.gpsError.set(null);
        this.accuracy.set(pos.coords.accuracy);
        const now = Date.now();
        if (now - this.lastPost < 10000) return; // send at most every 10 seconds
        this.lastPost = now;
        const speedKmh = pos.coords.speed != null ? pos.coords.speed * 3.6 : null;
        this.http.post(`${this.base}/location`, {
          latitude: pos.coords.latitude, longitude: pos.coords.longitude, speed: speedKmh, accuracy: pos.coords.accuracy,
        }).subscribe({
          next: () => this.lastSent.set(new Date().toISOString()),
          error: (e) => this.gpsError.set(e?.error?.message ?? 'Could not send location - will retry'),
        });
      },
      (err) => this.gpsError.set(err.code === 1
        ? 'Location permission denied. Please allow location for this site in the browser settings.'
        : 'Waiting for GPS signal...'),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  }

  private endWatch() {
    if (this.watchId != null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
    this.sending.set(false);
    void this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
  }

  private async requestWakeLock() {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
      if (nav.wakeLock) this.wakeLock = await nav.wakeLock.request('screen');
    } catch { /* not supported - fine */ }
  }
}
