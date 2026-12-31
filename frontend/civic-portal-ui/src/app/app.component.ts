import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './shared/components/navbar/navbar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent],
  template: `
    <div class="d-flex flex-column min-vh-100">
      <app-navbar />
      <main class="flex-grow-1 pb-5">
        <router-outlet />
      </main>
      <footer class="bg-white border-top py-3 mt-auto">
        <div class="container d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 small text-muted">
          <div class="d-flex align-items-center gap-2">
            <i class="bi bi-shield-check text-primary"></i>
            <span class="fw-semibold text-dark">CivicPulse</span>
            <span>&mdash; Municipal Issue Reporting &amp; SLA Resolution Portal</span>
          </div>
          <div>Open Governance &bull; Citizen-First Service Tracking</div>
        </div>
      </footer>
    </div>
  `
})
export class AppComponent {}
