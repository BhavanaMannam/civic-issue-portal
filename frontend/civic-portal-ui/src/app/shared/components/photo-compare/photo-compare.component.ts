import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { resolveAssetUrl } from '../../../core/models/issue.model';

@Component({
  selector: 'app-photo-compare',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (beforeSrc && afterSrc) {
      <div class="compare-wrapper">
        <div class="compare-stage">
          <img [src]="afterSrc" alt="Resolution proof" class="compare-img" />
          <div class="compare-overlay" [style.width.%]="sliderValue">
            <img [src]="beforeSrc" alt="Original evidence" class="compare-img" />
          </div>
          <div class="compare-divider" [style.left.%]="sliderValue">
            <span class="divider-handle"><i class="bi bi-arrows-expand-vertical"></i></span>
          </div>
          <span class="photo-tag tag-left">Before</span>
          <span class="photo-tag tag-right">After</span>
        </div>
        <div class="d-flex align-items-center gap-3 mt-2 px-1">
          <span class="small text-muted fw-medium">Before</span>
          <input
            type="range"
            class="form-range flex-grow-1"
            min="0"
            max="100"
            [(ngModel)]="sliderValue"
            aria-label="Compare before and after photos" />
          <span class="small text-muted fw-medium">After</span>
        </div>
      </div>
    } @else if (beforeSrc || afterSrc) {
      <div class="row g-3">
        @if (beforeSrc) {
          <div class="col-12">
            <div class="single-photo-card">
              <img [src]="beforeSrc" alt="Evidence photo" class="img-fluid rounded" />
              <span class="photo-tag tag-left">Evidence Photo</span>
            </div>
          </div>
        }
        @if (afterSrc) {
          <div class="col-12">
            <div class="single-photo-card">
              <img [src]="afterSrc" alt="Resolution photo" class="img-fluid rounded" />
              <span class="photo-tag tag-right">Resolution Proof</span>
            </div>
          </div>
        }
      </div>
    } @else {
      <div class="no-photo-box">
        <i class="bi bi-camera text-muted fs-2 mb-2"></i>
        <div class="small text-muted">No evidence or resolution photos uploaded yet.</div>
      </div>
    }
  `,
  styles: [`
    .compare-stage {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      border-radius: 0.75rem;
      border: 1px solid #e2e8f0;
      background: #0f172a;
    }
    .compare-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      user-select: none;
      pointer-events: none;
    }
    .compare-overlay {
      position: absolute;
      inset: 0 auto 0 0;
      overflow: hidden;
    }
    .compare-overlay .compare-img {
      max-width: none;
      width: 100%;
      min-width: 100%;
    }
    .compare-divider {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 2px;
      background: #fff;
      box-shadow: 0 0 8px rgba(0,0,0,0.4);
      pointer-events: none;
    }
    .divider-handle {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(90deg);
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: #fff;
      color: #0f2942;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.25);
      font-size: 0.9rem;
    }
    .single-photo-card {
      position: relative;
      border-radius: 0.75rem;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
    }
    .single-photo-card img {
      width: 100%;
      max-height: 380px;
      object-fit: cover;
      display: block;
    }
    .photo-tag {
      position: absolute;
      top: 10px;
      padding: 0.25rem 0.65rem;
      border-radius: 999px;
      background: rgba(15, 41, 66, 0.78);
      color: #fff;
      font-size: 0.72rem;
      font-weight: 600;
      backdrop-filter: blur(4px);
    }
    .tag-left { left: 10px; }
    .tag-right { right: 10px; }
    .no-photo-box {
      border: 1px dashed #cbd5e1;
      border-radius: 0.75rem;
      padding: 2.25rem 1rem;
      text-align: center;
      background: #f8fafc;
    }
  `]
})
export class PhotoCompareComponent {
  @Input() evidenceUrl?: string | null;
  @Input() resolutionUrl?: string | null;
  sliderValue = 50;

  get beforeSrc(): string | null {
    return resolveAssetUrl(this.evidenceUrl);
  }

  get afterSrc(): string | null {
    return resolveAssetUrl(this.resolutionUrl);
  }
}
