import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';

export interface PublicCompany { companyName: string; address?: string; phone?: string; email?: string; website?: string; logoDataUrl?: string }

@Component({
  selector: 'lt-public-header',
  imports: [RouterLink],
  template: `
    <header class="pub-head">
      <div class="container d-flex align-items-center py-2">
        <a routerLink="/" class="d-flex align-items-center gap-2 text-decoration-none text-white">
          @if (company()?.logoDataUrl) { <img [src]="company()!.logoDataUrl" alt="" style="height: 36px; background:#fff; border-radius:6px; padding:2px"> }
          @else { <i class="bi bi-truck-front-fill fs-3"></i> }
          <span class="fw-bold fs-5">{{ company()?.companyName || 'LogiTrack' }}</span>
        </a>
        <nav class="ms-auto d-flex gap-3 align-items-center">
          <a routerLink="/track" class="text-white text-decoration-none small"><i class="bi bi-geo-alt"></i> Track</a>
          @if (company()?.phone) { <a [href]="'tel:' + company()!.phone" class="text-white text-decoration-none small d-none d-sm-inline"><i class="bi bi-telephone"></i> {{ company()!.phone }}</a> }
          <a routerLink="/login" class="btn btn-sm btn-light">Staff login</a>
        </nav>
      </div>
    </header>
  `,
  styles: `.pub-head { background: #0b2a5b; }`,
})
export class PublicHeaderComponent implements OnInit {
  private http = inject(HttpClient);
  company = signal<PublicCompany | null>(null);
  ngOnInit() {
    this.http.get<PublicCompany>('/api/public/company').subscribe({ next: (c) => this.company.set(c), error: () => {} });
  }
}
