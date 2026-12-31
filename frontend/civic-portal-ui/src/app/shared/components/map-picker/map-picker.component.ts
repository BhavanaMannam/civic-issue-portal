import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as L from 'leaflet';

export interface MapCoordinates {
  latitude: number;
  longitude: number;
}

@Component({
  selector: 'app-map-picker',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="map-shell">
      <div #mapContainer [style.height]="height" class="w-100 rounded"></div>
      @if (interactive) {
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 small text-muted">
          <span>
            <i class="bi bi-geo-alt-fill text-danger me-1"></i>
            Click on the map or drag the pin to set the exact issue location.
          </span>
          <button type="button" class="btn btn-sm btn-outline-secondary" (click)="useCurrentLocation()">
            <i class="bi bi-crosshair me-1"></i>Use My Location
          </button>
        </div>
      }
      @if (geoError) {
        <div class="small text-danger mt-1">{{ geoError }}</div>
      }
    </div>
  `,
  styles: [`
    .map-shell {
      position: relative;
      width: 100%;
    }
    .map-shell > div:first-child {
      border: 1px solid #cbd5e1;
      overflow: hidden;
    }
  `]
})
export class MapPickerComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapContainer', { static: true }) mapEl!: ElementRef<HTMLDivElement>;

  @Input() latitude: number | null | undefined = 16.2359;
  @Input() longitude: number | null | undefined = 80.0496;
  @Input() interactive = true;
  @Input() height = '300px';
  @Input() zoom = 14;
  @Input() markers: Array<{ id: number; title: string; ticketCode: string; lat: number; lng: number; color?: string }> = [];

  @Output() locationChange = new EventEmitter<MapCoordinates>();
  @Output() markerClick = new EventEmitter<number>();

  geoError = '';
  private map?: L.Map;
  private marker?: L.Marker;
  private markerLayer = L.layerGroup();

  private readonly defaultIcon = L.icon({
    iconUrl: 'assets/leaflet/marker-icon.png',
    iconRetinaUrl: 'assets/leaflet/marker-icon-2x.png',
    shadowUrl: 'assets/leaflet/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  });

  ngAfterViewInit(): void {
    const lat = this.latitude ?? 16.2359;
    const lng = this.longitude ?? 80.0496;

    this.map = L.map(this.mapEl.nativeElement, {
      center: [lat, lng],
      zoom: this.zoom,
      scrollWheelZoom: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(this.map);

    this.markerLayer.addTo(this.map);

    if (this.markers.length > 0) {
      this.renderMarkers();
    } else if (this.latitude != null && this.longitude != null) {
      this.placeSingleMarker(lat, lng);
    }

    if (this.interactive) {
      this.map.on('click', (e: L.LeafletMouseEvent) => {
        this.placeSingleMarker(e.latlng.lat, e.latlng.lng);
        this.emitCoords(e.latlng.lat, e.latlng.lng);
      });
    }

    setTimeout(() => this.map?.invalidateSize(), 150);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.map) return;

    if (changes['markers']) {
      this.renderMarkers();
    } else if (
      (changes['latitude'] || changes['longitude']) &&
      this.latitude != null &&
      this.longitude != null &&
      this.markers.length === 0
    ) {
      this.placeSingleMarker(this.latitude, this.longitude);
      this.map.panTo([this.latitude, this.longitude]);
    }
  }

  useCurrentLocation(): void {
    this.geoError = '';
    if (!navigator.geolocation) {
      this.geoError = 'Geolocation is not supported by your browser.';
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.placeSingleMarker(lat, lng);
        this.map?.setView([lat, lng], 16);
        this.emitCoords(lat, lng);
      },
      () => {
        this.geoError = 'Unable to retrieve your current location. Please drop a pin manually.';
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private placeSingleMarker(lat: number, lng: number): void {
    if (!this.map) return;
    if (this.marker) {
      this.marker.setLatLng([lat, lng]);
    } else {
      this.marker = L.marker([lat, lng], {
        draggable: this.interactive,
        icon: this.defaultIcon
      }).addTo(this.map);

      if (this.interactive) {
        this.marker.on('dragend', () => {
          const pos = this.marker?.getLatLng();
          if (pos) {
            this.emitCoords(pos.lat, pos.lng);
          }
        });
      }
    }
  }

  private renderMarkers(): void {
    if (!this.map) return;
    this.markerLayer.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    for (const m of this.markers) {
      const circle = L.circleMarker([m.lat, m.lng], {
        radius: 9,
        fillColor: m.color ?? '#1d5d9b',
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9
      }).bindPopup(
        `<div style="min-width:160px;">
          <div style="font-size:11px;font-weight:700;color:#64748b;">${this.escapeHtml(m.ticketCode)}</div>
          <div style="font-weight:600;margin:2px 0 6px;">${this.escapeHtml(m.title)}</div>
          <a href="/issues/${m.id}" style="font-size:12px;font-weight:600;">View details &rarr;</a>
        </div>`
      );

      circle.on('click', () => this.markerClick.emit(m.id));
      circle.addTo(this.markerLayer);
      bounds.push([m.lat, m.lng]);
    }

    if (bounds.length > 0) {
      this.map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [32, 32], maxZoom: 15 });
    }
  }

  private emitCoords(lat: number, lng: number): void {
    this.locationChange.emit({
      latitude: Math.round(lat * 1_000_000) / 1_000_000,
      longitude: Math.round(lng * 1_000_000) / 1_000_000
    });
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
