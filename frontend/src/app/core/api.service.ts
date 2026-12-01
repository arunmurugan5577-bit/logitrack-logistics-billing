import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  get<T>(url: string, params?: Record<string, string | number | undefined | null>): Observable<T> {
    let p = new HttpParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
    });
    return this.http.get<T>(`/api/${url}`, { params: p });
  }
  post<T>(url: string, body: unknown = {}): Observable<T> { return this.http.post<T>(`/api/${url}`, body); }
  put<T>(url: string, body: unknown): Observable<T> { return this.http.put<T>(`/api/${url}`, body); }
  patch<T>(url: string, body: unknown): Observable<T> { return this.http.patch<T>(`/api/${url}`, body); }
  delete(url: string): Observable<void> { return this.http.delete<void>(`/api/${url}`); }

  /** Opens a PDF from a protected endpoint in a new tab. */
  openPdf(url: string) {
    const win = window.open('', '_blank');
    this.http.get(`/api/${url}`, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const objectUrl = URL.createObjectURL(blob);
        if (win) win.location.href = objectUrl;
        else window.location.href = objectUrl;
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      },
      error: () => win?.close(),
    });
  }

  download(url: string, filename: string, params?: Record<string, string>) {
    this.http.get(`/api/${url}`, { responseType: 'blob', params }).subscribe((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    });
  }
}
