"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import type { MapPoint } from "./types";

export default function DiscoveryMap({
  points,
  center = [20, 0],
  zoom = 2,
  className = "h-[420px]",
}: {
  points: MapPoint[];
  center?: [number, number];
  zoom?: number;
  className?: string;
}) {
  return (
    <div className={`${className} overflow-hidden rounded-xl border border-white/10`}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={false}
        preferCanvas
        worldCopyJump
        style={{ height: "100%", width: "100%" }}
      >
        {/* The local world tile stays beneath the detailed tiles at every zoom. */}
        <TileLayer
          url="/maps/world-overview.svg"
          attribution='Map data: <a href="https://www.naturalearthdata.com/">Natural Earth</a>'
          minNativeZoom={0}
          maxNativeZoom={0}
          maxZoom={19}
          zIndex={1}
        />
        <TileLayer
          minZoom={4}
          maxZoom={19}
          zIndex={2}
          className="discovery-detail-tiles"
          errorTileUrl={L.Util.emptyImageUrl}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {points.map((p) => (
          <CircleMarker
            key={p.slug}
            center={[p.lat, p.lng]}
            radius={6}
            pathOptions={{ color: "#03040a", weight: 1.5, fillColor: p.color, fillOpacity: 0.95 }}
          >
            <Popup>
              <div style={{ minWidth: 180 }}>
                <div style={{ fontSize: 11, opacity: 0.7 }}>
                  {p.categoryEmoji} {p.categoryName} · {p.year}
                </div>
                <a
                  href={`/discoveries/${p.slug}`}
                  style={{ fontWeight: 600, fontSize: 14, display: "block", marginTop: 2 }}
                >
                  {p.title}
                </a>
                {p.depthMeters != null ? (
                  <div style={{ fontSize: 12, opacity: 0.7, marginTop: 4 }}>
                    Depth: {p.depthMeters.toLocaleString()} m
                  </div>
                ) : null}
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
