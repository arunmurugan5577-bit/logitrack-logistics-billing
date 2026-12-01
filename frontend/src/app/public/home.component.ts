import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PublicHeaderComponent } from './public-header.component';

@Component({
  selector: 'lt-home',
  imports: [FormsModule, PublicHeaderComponent],
  template: `
    <lt-public-header />
    <section class="hero">
      <div class="container py-5">
        <div class="row align-items-center g-4">
          <div class="col-lg-6 text-white">
            <h1 class="display-5 fw-bold">Know where your goods are. <span class="text-info">Live.</span></h1>
            <p class="lead opacity-75">Enter the tracking number from your booking SMS / WhatsApp to see your vehicle moving on the map in real time.</p>
            <form class="track-box d-flex gap-2 mt-4" (ngSubmit)="go()">
              <input class="form-control form-control-lg" name="no" [(ngModel)]="no" placeholder="Tracking number, e.g. TRK8F3K2A7B" autocomplete="off">
              <button class="btn btn-warning btn-lg px-4 fw-semibold"><i class="bi bi-search"></i> Track</button>
            </form>
          </div>
          <div class="col-lg-6 d-none d-lg-block text-center">
            <i class="bi bi-truck big-truck"></i>
          </div>
        </div>
      </div>
    </section>
    <section class="container py-5">
      <div class="row g-4 text-center">
        <div class="col-md-4"><i class="bi bi-broadcast fs-1 text-primary"></i><h5 class="mt-2">Live GPS tracking</h5><p class="text-muted">See the exact vehicle position, speed and route travelled.</p></div>
        <div class="col-md-4"><i class="bi bi-list-check fs-1 text-primary"></i><h5 class="mt-2">Step-by-step status</h5><p class="text-muted">Booked, packed, loaded, in transit, unloaded and delivered.</p></div>
        <div class="col-md-4"><i class="bi bi-shield-check fs-1 text-primary"></i><h5 class="mt-2">Safe handling</h5><p class="text-muted">Professional packing, loading and unloading by trained labour.</p></div>
      </div>
    </section>
  `,
  styles: `
    .hero { background: linear-gradient(135deg, #0b2a5b 0%, #1565c0 100%); }
    .track-box { max-width: 560px; }
    .big-truck { font-size: 14rem; color: rgba(255,255,255,.18); }
  `,
})
export class HomeComponent {
  private router = inject(Router);
  no = '';
  go() {
    const v = this.no.trim().toUpperCase();
    if (v) this.router.navigate(['/track', v]);
  }
}
