import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MarkerClusterGroup, type MarkerCluster } from 'leaflet.markercluster';
import { useEffect } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import { useNavigate } from 'react-router-dom';
import { useRaceStats, type RaceStats } from '../data/hooks';
import { formatShort } from '../lib/dates';
import { badgeLabel } from '../lib/distances';
import type { Race } from '../lib/types';
import { placeLabel } from '../lib/geo';

const FRANCE: [number, number] = [48.8, 2.1];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function FitBounds({ races, center }: { races: Race[]; center: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    const pts = races.map((r) => [r.lat!, r.lng!] as [number, number]);
    if (center) pts.push([center.lat, center.lng]);
    if (pts.length === 1) map.setView(pts[0], 10);
    else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 11 });
  }, [races, center, map]);
  return null;
}

interface PinData {
  race: Race;
  s: RaceStats;
}

function popupHtml({ race, s }: PinData) {
  const n = s.registered.length;
  const m = s.interested.length;
  return `<strong>${esc(race.name)}</strong><br>${esc(formatShort(race.date))} · ${esc(placeLabel(race))}<br>${n} inscrit${n > 1 ? 's' : ''} · ${m} y pense${m > 1 ? 'nt' : ''}<br><a href="/course/${encodeURIComponent(race.id)}" data-nav>Voir la course →</a>`;
}

/**
 * Regroupement des repères : les courses proches forment une pastille avec leur nombre ;
 * toucher la pastille zoome, et si les courses sont au même endroit (même ville),
 * elles s'écartent en éventail pour être sélectionnables une à une.
 */
function ClusterLayer({ pins }: { pins: PinData[] }) {
  const map = useMap();
  const nav = useNavigate();

  // liens des popups : navigation interne (pas de rechargement de page)
  useEffect(() => {
    const el = map.getContainer();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest('a[data-nav]') as HTMLAnchorElement | null;
      if (!a) return;
      e.preventDefault();
      nav(a.getAttribute('href')!);
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [map, nav]);

  useEffect(() => {
    const group = new MarkerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 48,
      spiderfyDistanceMultiplier: 2.2,
      iconCreateFunction: (cluster: MarkerCluster) => {
        const markers = cluster.getAllChildMarkers() as unknown as { options: { mine?: boolean } }[];
        const mine = markers.some((mk) => mk.options.mine);
        const count = cluster.getChildCount();
        return L.divIcon({
          className: '',
          html: `<span class="cluster${mine ? ' cluster--mine' : ''}" aria-label="${count} courses">${count}</span>`,
          iconSize: [44, 44],
          iconAnchor: [22, 22]
        });
      }
    });
    for (const p of pins) {
      const n = p.s.registered.length;
      const mine = p.s.mine?.status === 'registered';
      const cls = mine ? 'pin--in' : n > 0 ? `pin--${p.race.kind}` : 'pin--none';
      const marker = L.marker([p.race.lat!, p.race.lng!], {
        title: p.race.name,
        icon: L.divIcon({
          className: '',
          html: `<span class="pin ${cls}">${esc(badgeLabel(p.race))}${n ? ` · ${n}` : ''}</span>`,
          // le libellé est centré au-dessus du point par le CSS (.pin)
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        })
      });
      (marker.options as { mine?: boolean }).mine = mine;
      marker.bindPopup(popupHtml(p));
      group.addLayer(marker as unknown as Parameters<typeof group.addLayer>[0]);
    }
    // l'éventail s'ouvre autour du groupe : on le recentre pour qu'il ne déborde pas de l'écran
    // les types du plugin v2 visent Leaflet 2 ; à l'exécution il est compatible Leaflet 1.9
    const layer = group as unknown as L.FeatureGroup;
    layer.on('spiderfied', (e) => map.panTo((e as unknown as { cluster: L.Marker }).cluster.getLatLng()));
    map.addLayer(layer);
    return () => {
      map.removeLayer(layer);
    };
  }, [map, pins]);
  return null;
}

export default function RaceMap({ races, center }: { races: Race[]; center: { lat: number; lng: number } | null }) {
  const stats = useRaceStats();
  const placed = races.filter((r) => r.lat != null && r.lng != null);
  const pins = placed.map((race) => ({ race, s: stats(race.id) }));
  return (
    <div className="mapbox">
      <MapContainer center={FRANCE} zoom={9} maxZoom={18} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <FitBounds races={placed} center={center} />
        <ClusterLayer pins={pins} />
      </MapContainer>
    </div>
  );
}
