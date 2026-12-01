import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const isPrivateApi = req.url.startsWith('/api/') && !req.url.startsWith('/api/public/')
    && !req.url.startsWith('/api/driver/') && !req.url.startsWith('/api/auth/login');
  const token = auth.token;
  if (isPrivateApi && token) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && isPrivateApi) auth.logout();
      return throwError(() => err);
    }),
  );
};
