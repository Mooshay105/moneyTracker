"use client";
import { useRef, useEffect } from "react";
import { journey, type Stop, type Point } from "./travel";
import "leaflet/dist/leaflet.css";

export function Journey({ rows }: { rows: Stop[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const { km, days, stops } = journey(rows);
  const locations = stops.filter((r) => r.point);
  const route = JSON.stringify(stops);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    let cleanup = () => {};
    import("leaflet").then((L) => {
      if (cancelled) return;
      const map = L.map(el, {
        scrollWheelZoom: false,
        attributionControl: false,
      });
      L.control.attribution({ prefix: false }).addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const points: Point[] = [];
      const labels = new Map<string, string[]>();
      stops.forEach(({ city, date, point }, i) => {
        if (!point) return;
        const prev = stops[i - 1]?.point;
        if (prev)
          L.polyline([prev, point], {
            color: "#08664f",
            weight: 3,
            dashArray: "6 5",
          }).addTo(map);
        const key = point.join(",");
        if (!labels.has(key)) {
          labels.set(key, []);
          points.push(point);
        }
        labels.get(key)!.push(i + 1 + ". " + city + " · " + date);
      });
      for (const point of points) {
        const content = document.createElement("div");
        content.style.whiteSpace = "pre-line";
        content.textContent = labels.get(point.join(","))!.join("\n");
        const marker = L.marker(point, {
          title: content.textContent,
          icon: L.divIcon({
            className: "stopmarker",
            html: String(stops.findIndex((s) => s.point === point) + 1),
            iconSize: [26, 26],
          }),
        }).addTo(map);
        marker.bindPopup(content);
      }
      map.fitBounds(points, { padding: [26, 26], maxZoom: 11 });
      const resize = new ResizeObserver(() => map.invalidateSize());
      resize.observe(el);
      cleanup = () => {
        resize.disconnect();
        map.remove();
      };
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [route]);
  return (
    <section className="journey">
      <div className="stats">
        <span>
          <strong>{km.toLocaleString()} km</strong>Estimated distance
        </span>
        <span>
          <strong>
            {days} {days === 1 ? "day" : "days"}
          </strong>
          First to latest sighting
        </span>
      </div>
      {locations.length > 0 && (
        <div
          className="map"
          ref={ref}
          aria-label="Journey map, oldest sighting first"
        />
      )}
      <small>
        Based on town centres from{" "}
        <a href="https://www.geonames.org/">GeoNames</a>.{" "}
        {locations.length !== rows.length &&
          "Unrecognised towns and their legs are excluded."}
      </small>
    </section>
  );
}
