import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

export interface Session { token: string; username: string; fullName: string; role: 'ADMIN' | 'STAFF' }

const KEY = 'logitrack.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  readonly session = signal<Session | null>(this.restore());
  readonly isLoggedIn = computed(() => !!this.session());
  readonly isAdmin = computed(() => this.session()?.role === 'ADMIN');

  get token(): string | null {
    return this.session()?.token ?? null;
  }

  login(username: string, password: string): Observable<Session> {
    return this.http.post<Session>('/api/auth/login', { username, password }).pipe(
      tap((s) => {
        localStorage.setItem(KEY, JSON.stringify(s));
        this.session.set(s);
      }),
    );
  }

  logout(redirect = true) {
    localStorage.removeItem(KEY);
    this.session.set(null);
    if (redirect) this.router.navigateByUrl('/login');
  }

  private restore(): Session | null {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null') as Session | null;
      if (!s?.token) return null;
      const payload = JSON.parse(atob(s.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (payload.exp && payload.exp * 1000 < Date.now()) return null;
      return s;
    } catch {
      return null;
    }
  }
}
