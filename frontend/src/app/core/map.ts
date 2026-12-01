import * as L from 'leaflet';

export const DEFAULT_CENTER: L.LatLngTuple = [11.1271, 78.6569]; // Tamil Nadu

export function createMap(el: HTMLElement, center: L.LatLngTuple = DEFAULT_CENTER, zoom = 7): L.Map {
  const map = L.map(el, { zoomControl: true }).setView(center, zoom);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  return map;
}

export function truckIcon(active: boolean): L.DivIcon {
  return L.divIcon({
    className: 'lt-marker',
    html: `<div class="lt-truck ${active ? 'on' : 'off'}"><i class="bi bi-truck"></i></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

export function pinIcon(kind: 'from' | 'to'): L.DivIcon {
  return L.divIcon({
    className: 'lt-marker',
    html: `<div class="lt-pin ${kind}"><i class="bi bi-geo-alt-fill"></i></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -28],
  });
}

export function timeAgo(iso?: string | null): string {
  if (!iso) return 'never';
  const sec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.round(sec / 60)} min ago`;
  if (sec < 86400) return `${Math.round(sec / 3600)} hr ago`;
  return `${Math.round(sec / 86400)} days ago`;
}

export function escapeHtml(s?: string | null): string {
  return (s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
