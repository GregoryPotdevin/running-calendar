import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { useRaceStats } from '../data/hooks';
import { formatShort } from '../lib/dates';
import { badgeLabel } from '../lib/distances';
import type { Race } from '../lib/types';
import { placeLabel } from '../lib/geo';

const FRANCE: [number, number] = [48.8, 2.1];

function FitBounds({ races, center }: { races: Race[]; center: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    const pts = races.filter((r) => r.lat != null && r.lng != null).map((r) => [r.lat!, r.lng!] as [number, number]);
    if (center) pts.push([center.lat, center.lng]);
    if (pts.length === 1) map.setView(pts[0], 10);
    else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 11 });
  }, [races, center, map]);
  return null;
}

export default function RaceMap({ races, center }: { races: Race[]; center: { lat: number; lng: number } | null }) {
  const stats = useRaceStats();
  const placed = races.filter((r) => r.lat != null && r.lng != null);
  return (
    <div className="mapbox">
      <MapContainer center={FRANCE} zoom={9} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <FitBounds races={placed} center={center} />
        {placed.map((r) => {
          const s = stats(r.id);
          const n = s.registered.length;
          const cls = s.mine?.status === 'registered' ? 'pin--in' : n > 0 ? `pin--${r.kind}` : 'pin--none';
          const icon = L.divIcon({
            className: '',
            html: `<span class="pin ${cls}">${badgeLabel(r)}${n ? ` · ${n}` : ''}</span>`,
            // le libellé est centré au-dessus du point par le CSS (.pin)
            iconSize: [0, 0],
            iconAnchor: [0, 0]
          });
          return (
            <Marker key={r.id} position={[r.lat!, r.lng!]} icon={icon} title={r.name}>
              <Popup>
                <strong>{r.name}</strong>
                <br />
                {formatShort(r.date)} · {placeLabel(r)}
                <br />
                {n} inscrit{n > 1 ? 's' : ''} · {s.interested.length} y pense{s.interested.length > 1 ? 'nt' : ''}
                <br />
                <Link to={`/course/${r.id}`}>Voir la course →</Link>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
