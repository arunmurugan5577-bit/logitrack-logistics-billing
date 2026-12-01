import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; text: string; kind: 'success' | 'error' | 'info' }

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly items = signal<Toast[]>([]);
  private seq = 0;

  show(text: string, kind: Toast['kind'] = 'info', ms = 3500) {
    const id = ++this.seq;
    this.items.update((l) => [...l, { id, text, kind }]);
    setTimeout(() => this.dismiss(id), ms);
  }
  success(text: string) { this.show(text, 'success'); }
  error(text: string) { this.show(text, 'error', 6000); }
  info(text: string) { this.show(text, 'info'); }
  dismiss(id: number) { this.items.update((l) => l.filter((t) => t.id !== id)); }

  /** Shows the message returned by the API (or a generic one). */
  fail(err: unknown, fallback = 'Something went wrong') {
    const e = err as { error?: { message?: string }; status?: number };
    if (e?.status === 0) this.error('Cannot reach the server. Is the backend running?');
    else this.error(e?.error?.message || fallback);
  }
}
