import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'lt-login',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="wrap">
      <form class="card p-4" (ngSubmit)="submit()">
        <div class="text-center mb-3">
          <div class="logo"><i class="bi bi-truck-front-fill"></i></div>
          <h1 class="h4 mt-2 mb-0">LogiTrack</h1>
          <div class="text-muted small">Logistics Billing &amp; Live Tracking</div>
        </div>
        <label class="form-label">Username</label>
        <input class="form-control mb-3" name="u" [(ngModel)]="username" autocomplete="username" required autofocus>
        <label class="form-label">Password</label>
        <input class="form-control mb-3" type="password" name="p" [(ngModel)]="password" autocomplete="current-password" required>
        <button class="btn btn-brand w-100" [disabled]="busy">
          @if (busy) { <span class="spinner-border spinner-border-sm"></span> } Login
        </button>
        <a routerLink="/" class="d-block text-center small mt-3">Track a shipment instead</a>
      </form>
    </div>
  `,
  styles: `
    .wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #0b2a5b, #1565c0); padding: 1rem; }
    form { width: 100%; max-width: 380px; }
    .logo { width: 56px; height: 56px; border-radius: 16px; background: #e8f0fe; color: var(--brand); font-size: 28px; display: inline-flex; align-items: center; justify-content: center; }
  `,
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);
  username = '';
  password = '';
  busy = false;

  constructor() {
    if (this.auth.isLoggedIn()) this.router.navigateByUrl('/app');
  }

  submit() {
    if (!this.username || !this.password) return;
    this.busy = true;
    this.auth.login(this.username, this.password).subscribe({
      next: () => this.router.navigateByUrl('/app'),
      error: (e) => { this.busy = false; this.toast.fail(e, 'Login failed'); },
    });
  }
}
