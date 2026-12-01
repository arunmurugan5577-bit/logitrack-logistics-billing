import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { ApiService } from '../../core/api.service';
import { createMap, pinIcon } from '../../core/map';
import { Driver, Place, Shipment, Vehicle } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ClientPickerComponent } from '../../shared/client-picker.component';

@Component({
  selector: 'lt-shipment-form',
  imports: [FormsModule, RouterLink, ClientPickerComponent],
  template: `
    <div class="d-flex align-items-center gap-2 mb-3">
      <a [routerLink]="s.id ? ['/app/shipments', s.id] : '/app/shipments'" class="btn btn-sm btn-light"><i class="bi bi-arrow-left"></i></a>
      <h1 class="page-title">{{ s.id ? 'Edit booking ' + s.bookingNumber : 'New Booking' }}</h1>
    </div>
    <form (ngSubmit)="save()">
      <div class="row g-3">
        <div class="col-lg-6">
          <div class="card mb-3">
            <div class="card-header">Client &amp; material</div>
            <div class="card-body row g-3">
              <div class="col-12"><lt-client-picker [(clientId)]="clientId" /></div>
              <div class="col-12"><label class="form-label">Material description</label>
                <textarea class="form-control" rows="2" name="md" [(ngModel)]="s.materialDescription"></textarea></div>
              <div class="col-md-6"><label class="form-label">Quantity</label><input class="form-control" name="q" [(ngModel)]="s.quantity" placeholder="e.g. 40 boxes"></div>
              <div class="col-md-6"><label class="form-label">Weight</label><input class="form-control" name="w" [(ngModel)]="s.weight" placeholder="e.g. 1.2 Ton"></div>
              <div class="col-md-6"><label class="form-label">Pickup date</label><input class="form-control" type="date" name="pd" [(ngModel)]="s.pickupDate"></div>
              <div class="col-md-6"><label class="form-label">Expected delivery</label><input class="form-control" type="date" name="ed" [(ngModel)]="s.expectedDeliveryDate"></div>
            </div>
          </div>
          <div class="card">
            <div class="card-header">Vehicle &amp; driver</div>
            <div class="card-body row g-3">
              <div class="col-md-6"><label class="form-label">Driver</label>
                <select class="form-select" name="drv" [(ngModel)]="driverId" (ngModelChange)="onDriver()">
                  <option [ngValue]="null">-- not assigned --</option>
                  @for (d of drivers(); track d.id) { <option [ngValue]="d.id">{{ d.name }} {{ d.phone ? '(' + d.phone + ')' : '' }}</option> }
                </select></div>
              <div class="col-md-6"><label class="form-label">Vehicle</label>
                <select class="form-select" name="veh" [(ngModel)]="vehicleId">
                  <option [ngValue]="null">-- not assigned --</option>
                  @for (v of vehicles(); track v.id) { <option [ngValue]="v.id">{{ v.vehicleNumber }} · {{ v.vehicleType }}</option> }
                </select></div>
              <div class="col-12"><label class="form-label">Notes</label><textarea class="form-control" rows="2" name="n" [(ngModel)]="s.notes"></textarea></div>
            </div>
          </div>
        </div>

        <div class="col-lg-6">
          <div class="card">
            <div class="card-header">Route (pickup &amp; drop points)</div>
            <div class="card-body">
              <div class="row g-2 mb-2">
                <div class="col-md-6">
                  <label class="form-label text-primary"><i class="bi bi-geo-alt-fill"></i> From</label>
                  <input class="form-control" name="fp" [(ngModel)]="s.fromPlace" placeholder="Pickup place">
                  <select class="form-select form-select-sm mt-1" [ngModel]="null" name="fps" (ngModelChange)="usePlace('from', $event)">
                    <option [ngValue]="null">Pick saved location...</option>
                    @for (p of places(); track p.id) { <option [ngValue]="p">{{ p.name }}</option> }
                  </select>
                </div>
                <div class="col-md-6">
                  <label class="form-label text-danger"><i class="bi bi-geo-alt-fill"></i> To</label>
                  <input class="form-control" name="tp" [(ngModel)]="s.toPlace" placeholder="Drop place">
                  <select class="form-select form-select-sm mt-1" [ngModel]="null" name="tps" (ngModelChange)="usePlace('to', $event)">
                    <option [ngValue]="null">Pick saved location...</option>
                    @for (p of places(); track p.id) { <option [ngValue]="p">{{ p.name }}</option> }
                  </select>
                </div>
              </div>
              <div class="btn-group btn-group-sm mb-2">
                <button type="button" class="btn" [class.btn-primary]="mode === 'from'" [class.btn-outline-primary]="mode !== 'from'" (click)="mode = 'from'">Click map to set pickup</button>
                <button type="button" class="btn" [class.btn-danger]="mode === 'to'" [class.btn-outline-danger]="mode !== 'to'" (click)="mode = 'to'">Click map to set drop</button>
              </div>
              <div #map style="height: 360px; border-radius: .5rem"></div>
              <div class="small text-muted mt-1">Pickup: {{ fmt(s.fromLat, s.fromLng) }} · Drop: {{ fmt(s.toLat, s.toLng) }}
                — map points are needed for the client's route map and the demo simulation.</div>
            </div>
          </div>
        </div>
      </div>
      <div class="text-end mt-3">
        <button class="btn btn-brand" [disabled]="saving || !clientId()"><i class="bi bi-save"></i> Save booking</button>
      </div>
    </form>
  `,
})
export class ShipmentFormComponent implements OnInit, AfterViewInit, OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  mapEl = viewChild.required<ElementRef<HTMLDivElement>>('map');

  s: Shipment = { client: null, pickupDate: new Date().toLocaleDateString('en-CA') };
  clientId = signal<number | null>(null);
  driverId: number | null = null;
  vehicleId: number | null = null;
  drivers = signal<Driver[]>([]);
  vehicles = signal<Vehicle[]>([]);
  places = signal<Place[]>([]);
  mode: 'from' | 'to' = 'from';
  saving = false;

  private map?: L.Map;
  private fromMarker?: L.Marker;
  private toMarker?: L.Marker;
  private line?: L.Polyline;

  ngOnInit() {
    this.api.get<Driver[]>('drivers').subscribe((d) => this.drivers.set(d.filter((x) => x.active !== false)));
    this.api.get<Vehicle[]>('vehicles').subscribe((v) => this.vehicles.set(v.filter((x) => x.active !== false)));
    this.api.get<Place[]>('places').subscribe((p) => this.places.set(p));
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.api.get<Shipment>(`shipments/${id}`).subscribe((s) => {
        this.s = s;
        this.clientId.set((s.client as { id: number })?.id ?? null);
        this.driverId = (s.driver as { id: number } | null)?.id ?? null;
        this.vehicleId = (s.vehicle as { id: number } | null)?.id ?? null;
        this.drawMarkers(true);
      });
    }
  }

  ngAfterViewInit() {
    this.map = createMap(this.mapEl().nativeElement);
    this.map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = +e.latlng.lat.toFixed(6), lng = +e.latlng.lng.toFixed(6);
      if (this.mode === 'from') { this.s.fromLat = lat; this.s.fromLng = lng; this.mode = 'to'; }
      else { this.s.toLat = lat; this.s.toLng = lng; }
      this.drawMarkers();
    });
    this.drawMarkers(true);
  }

  ngOnDestroy() { this.map?.remove(); }

  onDriver() {
    const d = this.drivers().find((x) => x.id === this.driverId);
    const vid = (d?.vehicle as { id?: number } | null)?.id;
    if (vid) this.vehicleId = vid;
  }

  usePlace(kind: 'from' | 'to', p: Place | null) {
    if (!p) return;
    if (kind === 'from') { this.s.fromPlace = p.name; this.s.fromLat = p.latitude; this.s.fromLng = p.longitude; }
    else { this.s.toPlace = p.name; this.s.toLat = p.latitude; this.s.toLng = p.longitude; }
    this.drawMarkers(true);
  }

  fmt(lat?: number | null, lng?: number | null) {
    return lat != null && lng != null ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'not set';
  }

  private drawMarkers(fit = false) {
    if (!this.map) return;
    const pts: L.LatLngTuple[] = [];
    if (this.s.fromLat != null && this.s.fromLng != null) {
      const ll: L.LatLngTuple = [this.s.fromLat, this.s.fromLng];
      pts.push(ll);
      if (!this.fromMarker) this.fromMarker = L.marker(ll, { icon: pinIcon('from') }).addTo(this.map).bindTooltip('Pickup');
      else this.fromMarker.setLatLng(ll);
    }
    if (this.s.toLat != null && this.s.toLng != null) {
      const ll: L.LatLngTuple = [this.s.toLat, this.s.toLng];
      pts.push(ll);
      if (!this.toMarker) this.toMarker = L.marker(ll, { icon: pinIcon('to') }).addTo(this.map).bindTooltip('Drop');
      else this.toMarker.setLatLng(ll);
    }
    this.line?.remove();
    if (pts.length === 2) this.line = L.polyline(pts, { color: '#64748b', dashArray: '6 6' }).addTo(this.map);
    if (fit && pts.length) this.map.fitBounds(L.latLngBounds(pts).pad(0.3), { maxZoom: 12 });
  }

  save() {
    if (!this.clientId()) { this.toast.error('Please select a client'); return; }
    this.saving = true;
    const body: Shipment = {
      ...this.s,
      client: { id: this.clientId()! },
      driver: this.driverId ? { id: this.driverId } : null,
      vehicle: this.vehicleId ? { id: this.vehicleId } : null,
    };
    const req = this.s.id ? this.api.put<Shipment>(`shipments/${this.s.id}`, body) : this.api.post<Shipment>('shipments', body);
    req.subscribe({
      next: (saved) => { this.toast.success(`Booking ${saved.bookingNumber} saved`); this.router.navigate(['/app/shipments', saved.id]); },
      error: (e) => { this.saving = false; this.toast.fail(e); },
    });
  }
}
