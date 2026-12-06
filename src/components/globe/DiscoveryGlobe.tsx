"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import { MeshPhongMaterial } from "three";
import type { MapPoint } from "@/components/map/types";

/**
 * 3D interactive globe of discoveries. A self-contained stylized "data globe":
 * a solid on-brand sphere with graticule grid lines and a lightweight canvas marker
 * per discovery (placed by lat/lng); clicking a marker opens the discovery.
 * No external textures are fetched, so it renders reliably offline.
 */
export default function DiscoveryGlobe({
  points,
  className = "h-[70vh] min-h-[480px]",
  enableZoom = true,
  autoRotateSpeed = 0.6,
  chrome = true,
  onReady,
}: {
  points: MapPoint[];
  className?: string;
  /** Disable in embedded contexts (e.g. the homepage hero) so the wheel scrolls the page. */
  enableZoom?: boolean;
  autoRotateSpeed?: number;
  /** When false, skips the standalone border/background so the globe can sit inside a hero. */
  chrome?: boolean;
  /** Fires once the WebGL globe has mounted, so a poster underneath can fade out. */
  onReady?: () => void;
}) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  // Held in a ref so the ready signal fires exactly once, on first mount.
  const onReadyRef = useRef(onReady);
  const [size, setSize] = useState({ width: 0, height: 0 });

  // Measure the container so the canvas fills it (and tracks resizes).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () =>
      setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Auto-rotate and frame the globe once it is ready.
  useEffect(() => {
    const g = globeRef.current;
    if (!g) return;
    const controls = g.controls();
    controls.autoRotate = true;
    controls.autoRotateSpeed = autoRotateSpeed;
    controls.enableZoom = enableZoom;
    g.pointOfView({ lat: 15, lng: 0, altitude: 2.4 }, 0);
    onReadyRef.current?.();
    onReadyRef.current = undefined;
  }, [size.width, autoRotateSpeed, enableZoom]);

  // A solid on-brand sphere material so the globe is always visible, even if
  // the realistic Earth texture (loaded from a CDN) is slow or unavailable.
  const globeMaterial = useMemo(
    () =>
      new MeshPhongMaterial({
        color: "#0d1b34",
        emissive: "#0a1226",
        emissiveIntensity: 0.6,
        shininess: 6,
      }),
    [],
  );

  return (
    <div
      ref={containerRef}
      className={`${className} overflow-hidden ${
        chrome ? "rounded-xl border border-white/10 bg-abyss-950" : ""
      }`}
    >
      {size.width > 0 ? (
        <Globe
          ref={globeRef}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0,0,0,0)"
          globeMaterial={globeMaterial}
          showGraticules
          showAtmosphere
          atmosphereColor="#38e1ff"
          atmosphereAltitude={0.18}
          pointsData={points}
          pointLat={(d: object) => (d as MapPoint).lat}
          pointLng={(d: object) => (d as MapPoint).lng}
          pointColor={(d: object) => (d as MapPoint).color}
          pointRadius={0.27}
          pointAltitude={0.012}
          pointResolution={5}
          pointLabel={(d: object) => (d as MapPoint).title
            .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}
          onPointClick={(d: object) => {
            window.location.assign(`/discoveries/${encodeURIComponent((d as MapPoint).slug)}`);
          }}
        />
      ) : null}
    </div>
  );
}
