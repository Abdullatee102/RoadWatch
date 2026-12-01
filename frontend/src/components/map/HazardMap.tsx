"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { Compass, LocateFixed, Minus, Plus } from "lucide-react";
import type { GeoPoint } from "@roadwatch/shared";
import { useTheme } from "@/components/providers/ThemeProvider";
import { env } from "@/lib/env";
import type { HazardItem } from "@/types/api";

const OGBOMOSO_CENTER: [number, number] = [4.2436, 8.1333];

interface HazardMapProps {
  hazards?: HazardItem[];
  selectedHazardId?: string | null;
  onSelectHazard?: (hazard: HazardItem) => void;
  pickerMode?: boolean;
  pickerLocation?: GeoPoint | null;
  onPickLocation?: (point: GeoPoint) => void;
  onBoundsChange?: (bbox: string) => void;
  className?: string;
}

function getMarkerColor(hazard: HazardItem): string {
  if (hazard.severity === "high") return "#B91C1C";
  if (hazard.severity === "moderate") return "#F1B84B";
  if (hazard.lifecycle_status === "verified") return "#24B6A5";
  return "#123D56";
}

export function HazardMap({
  hazards = [],
  selectedHazardId,
  onSelectHazard,
  pickerMode = false,
  pickerLocation,
  onPickLocation,
  onBoundsChange,
  className = "h-[420px] w-full",
}: HazardMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const lastStyleRef = useRef<string | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const pickerMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const { resolvedTheme } = useTheme();
  const [mapError, setMapError] = useState<string | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const styleUrl =
    resolvedTheme === "dark"
      ? "mapbox://styles/mapbox/dark-v11"
      : "mapbox://styles/mapbox/streets-v12";

  useEffect(() => {
    if (!containerRef.current) return;
    mapboxgl.accessToken = env.NEXT_PUBLIC_MAPBOX_TOKEN;

    try {
      const initialCenter: [number, number] = pickerLocation
        ? [pickerLocation.longitude, pickerLocation.latitude]
        : OGBOMOSO_CENTER;

      lastStyleRef.current = styleUrl;

      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: styleUrl,
        center: initialCenter,
        zoom: 13,
      });

      map.on("error", () => {
        setMapError("Map tiles failed to load. You can still browse or enter coordinates.");
      });

      map.on("moveend", () => {
        if (!onBoundsChange) return;
        const b = map.getBounds();
        if (!b) return;
        const bbox = `${b.getWest().toFixed(5)},${b.getSouth().toFixed(5)},${b.getEast().toFixed(5)},${b.getNorth().toFixed(5)}`;
        onBoundsChange(bbox);
      });

      if (pickerMode && onPickLocation) {
        map.on("click", (e) => {
          onPickLocation({
            latitude: Number(e.lngLat.lat.toFixed(6)),
            longitude: Number(e.lngLat.lng.toFixed(6)),
          });
        });
      }

      mapRef.current = map;

      return () => {
        mapRef.current = null;
        lastStyleRef.current = null;
        markersRef.current.forEach((m) => m.remove());
        markersRef.current = [];
        pickerMarkerRef.current?.remove();
        pickerMarkerRef.current = null;
        try {
          map.remove();
        } catch {
          // Ignore Mapbox teardown race during React StrictMode double-unmount
        }
      };
    } catch {
      setMapError("Interactive map is unavailable in this browser.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickerMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || lastStyleRef.current === styleUrl) return;
    lastStyleRef.current = styleUrl;
    const applyStyle = () => {
      try {
        map.setStyle(styleUrl);
      } catch {
        // Ignore if map was unmounted before style change
      }
    };
    if (map.isStyleLoaded()) {
      applyStyle();
    } else {
      map.once("load", applyStyle);
    }
  }, [styleUrl]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || pickerMode) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = hazards.map((hazard) => {
      const el = document.createElement("button");
      el.type = "button";
      el.ariaLabel = `${hazard.category_name} (${hazard.severity} severity)`;
      const isSelected = hazard.id === selectedHazardId;
      el.style.width = isSelected ? "28px" : "22px";
      el.style.height = isSelected ? "28px" : "22px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = getMarkerColor(hazard);
      el.style.border = isSelected ? "3px solid #FFFFFF" : "2px solid #FFFFFF";
      el.style.boxShadow = "0 2px 8px rgba(15, 23, 42, 0.35)";
      el.style.cursor = "pointer";

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectHazard?.(hazard);
        map.flyTo({
          center: [hazard.longitude, hazard.latitude],
          zoom: Math.max(map.getZoom(), 14),
        });
      });

      return new mapboxgl.Marker({ element: el })
        .setLngLat([hazard.longitude, hazard.latitude])
        .addTo(map);
    });
  }, [hazards, selectedHazardId, onSelectHazard, pickerMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode || !pickerLocation) return;

    if (!pickerMarkerRef.current) {
      const marker = new mapboxgl.Marker({ color: "#123D56", draggable: true })
        .setLngLat([pickerLocation.longitude, pickerLocation.latitude])
        .addTo(map);

      marker.on("dragend", () => {
        const lngLat = marker.getLngLat();
        onPickLocation?.({
          latitude: Number(lngLat.lat.toFixed(6)),
          longitude: Number(lngLat.lng.toFixed(6)),
        });
      });

      pickerMarkerRef.current = marker;
    } else {
      pickerMarkerRef.current.setLngLat([pickerLocation.longitude, pickerLocation.latitude]);
    }
  }, [pickerMode, pickerLocation, onPickLocation]);

  const handleCenterOgbomoso = () => {
    mapRef.current?.flyTo({ center: OGBOMOSO_CENTER, zoom: 13 });
  };

  const handleLocateMe = () => {
    setGpsNotice(null);
    if (!navigator.geolocation) {
      setGpsNotice("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        };
        mapRef.current?.flyTo({ center: [pt.longitude, pt.latitude], zoom: 15 });
        if (pickerMode) {
          onPickLocation?.(pt);
        }
      },
      () => {
        setGpsNotice("Location access denied. Tap the map to place the pin manually.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] ${className}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {mapError ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-card)]/90 p-6 text-center text-sm text-[var(--text-secondary)]">
          {mapError}
        </div>
      ) : null}

      {/* Map Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Zoom in"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm hover:bg-[var(--bg-subtle)]"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Zoom out"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm hover:bg-[var(--bg-subtle)]"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleCenterOgbomoso}
          aria-label="Center on Ogbomoso"
          title="Center on Ogbomoso"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm hover:bg-[var(--bg-subtle)]"
        >
          <Compass className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleLocateMe}
          aria-label="Use my GPS location"
          title="Use my GPS location"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-card)] text-[#198E80] shadow-sm hover:bg-[var(--bg-subtle)] dark:text-[#24B6A5]"
        >
          <LocateFixed className="h-4 w-4" />
        </button>
      </div>

      {gpsNotice ? (
        <div className="absolute bottom-3 left-3 right-16 z-10 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/90 dark:text-amber-100">
          {gpsNotice}
        </div>
      ) : null}
    </div>
  );
}
