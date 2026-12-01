import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { CompanySettings } from '../core/models';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'lt-settings',
  imports: [FormsModule],
  template: `
    <h1 class="page-title mb-3"><i class="bi bi-gear text-brand"></i> Settings</h1>
    <div class="row g-3">
      <div class="col-lg-8">
        @if (s) {
          <form class="card" (ngSubmit)="save()">
            <div class="card-header">Company details (printed on quotations &amp; bills)</div>
            <div class="card-body">
              <fieldset [disabled]="!auth.isAdmin()">
                <div class="row g-3">
                  <div class="col-md-8"><label class="form-label">Company Name</label><input class="form-control" name="cn" [(ngModel)]="s.companyName" required></div>
                  <div class="col-md-4"><label class="form-label">GSTIN</label><input class="form-control" name="gst" [(ngModel)]="s.gstin"></div>
                  <div class="col-12"><label class="form-label">Address</label><textarea class="form-control" rows="2" name="addr" [(ngModel)]="s.address"></textarea></div>
                  <div class="col-md-4"><label class="form-label">Phone</label><input class="form-control" name="ph" [(ngModel)]="s.phone"></div>
                  <div class="col-md-4"><label class="form-label">Email</label><input class="form-control" name="em" [(ngModel)]="s.email"></div>
                  <div class="col-md-4"><label class="form-label">Website</label><input class="form-control" name="web" [(ngModel)]="s.website"></div>
                  <div class="col-md-4"><label class="form-label">State</label><input class="form-control" name="st" [(ngModel)]="s.state"></div>
                  <div class="col-md-4"><label class="form-label">Default GST %</label><input class="form-control" type="number" step="any" name="gp" [(ngModel)]="s.defaultGstPercent"></div>
                  <div class="col-md-4">
                    <label class="form-label">Logo</label>
                    <input class="form-control" type="file" accept="image/png,image/jpeg" (change)="logo($event)">
                  </div>
                  @if (s.logoDataUrl) {
                    <div class="col-12 d-flex align-items-center gap-3">
                      <img [src]="s.logoDataUrl" alt="logo" style="max-height: 60px">
                      <button type="button" class="btn btn-sm btn-outline-danger" (click)="s.logoDataUrl = null">Remove logo</button>
                    </div>
                  }
                  <div class="col-12"><hr class="my-1"><div class="fw-semibold">Bank details</div></div>
                  <div class="col-md-6"><label class="form-label">Bank Name</label><input class="form-control" name="bn" [(ngModel)]="s.bankName"></div>
                  <div class="col-md-6"><label class="form-label">Branch</label><input class="form-control" name="bb" [(ngModel)]="s.bankBranch"></div>
                  <div class="col-md-4"><label class="form-label">Account Number</label><input class="form-control" name="ba" [(ngModel)]="s.bankAccountNumber"></div>
                  <div class="col-md-4"><label class="form-label">IFSC</label><input class="form-control" name="bi" [(ngModel)]="s.bankIfsc"></div>
                  <div class="col-md-4"><label class="form-label">UPI ID</label><input class="form-control" name="upi" [(ngModel)]="s.upiId"></div>
                  <div class="col-12"><label class="form-label">Terms &amp; Conditions</label><textarea class="form-control" rows="3" name="tc" [(ngModel)]="s.termsAndConditions"></textarea></div>
                </div>
              </fieldset>
            </div>
            @if (auth.isAdmin()) {
              <div class="card-footer bg-white text-end"><button class="btn btn-brand">Save settings</button></div>
            } @else {
              <div class="card-footer bg-white small text-muted">Only an admin can change company settings.</div>
            }
          </form>
        }
      </div>
      <div class="col-lg-4">
        <form class="card" (ngSubmit)="changePassword()">
          <div class="card-header">Change my password</div>
          <div class="card-body">
            <label class="form-label">Current password</label>
            <input class="form-control mb-2" type="password" name="cp" [(ngModel)]="pw.current" required>
            <label class="form-label">New password</label>
            <input class="form-control mb-2" type="password" name="np" [(ngModel)]="pw.next" required minlength="6">
            <label class="form-label">Confirm new password</label>
            <input class="form-control mb-3" type="password" name="np2" [(ngModel)]="pw.confirm" required>
            <button class="btn btn-outline-primary w-100">Update password</button>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  auth = inject(AuthService);
  s: CompanySettings | null = null;
  pw = { current: '', next: '', confirm: '' };

  ngOnInit() {
    this.api.get<CompanySettings>('settings').subscribe((s) => (this.s = s));
  }

  logo(ev: Event) {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file || !this.s) return;
    if (file.size > 400 * 1024) { this.toast.error('Logo must be smaller than 400 KB'); return; }
    const reader = new FileReader();
    reader.onload = () => { if (this.s) this.s.logoDataUrl = String(reader.result); };
    reader.readAsDataURL(file);
  }

  save() {
    if (!this.s) return;
    this.api.put<CompanySettings>('settings', this.s).subscribe({
      next: (s) => { this.s = s; this.toast.success('Settings saved'); },
      error: (e) => this.toast.fail(e),
    });
  }

  changePassword() {
    if (this.pw.next !== this.pw.confirm) { this.toast.error('New passwords do not match'); return; }
    this.api.post('auth/change-password', { currentPassword: this.pw.current, newPassword: this.pw.next }).subscribe({
      next: () => { this.toast.success('Password changed'); this.pw = { current: '', next: '', confirm: '' }; },
      error: (e) => this.toast.fail(e),
    });
  }
}
