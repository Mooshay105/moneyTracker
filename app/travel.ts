import places from "./places.json";
import type { Entry } from "./model";

export type Stop = Pick<Entry, "serial" | "city" | "date" | "amount">;
export type Point = [number, number];
const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const coordinates = new Map<string, Point>();
for (const [name, [lat, lon]] of Object.entries(places)) {
  if (!coordinates.has(key(name)))
    coordinates.set(key(name), [lat, lon < 0 ? 360 + lon : lon]);
}
const aliases: Record<string, string> = {
  Manukau: "Manukau City",
  Wanganui: "Whanganui",
  "Mt Maunganui": "Mount Maunganui",
  "Auckland CBD": "Auckland",
  "Hutt City": "Lower Hutt",
  "Waiheke Island": "Oneroa",
};
for (const [name, target] of Object.entries(aliases))
  coordinates.set(key(name), coordinates.get(key(target))!);
export const locate = (city: string) =>
  coordinates.get(key(city.split(",")[0]));
export function distance([a, b]: Point, [c, d]: Point) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((c - a) * rad) / 2) ** 2 +
    Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(((d - b) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function journey(rows: Stop[]) {
  const stops = rows
    .slice()
    .reverse()
    .map((row) => ({ ...row, point: locate(row.city) }));
  let km = 0;
  stops.forEach(({ point }, i) => {
    const prev = stops[i - 1]?.point;
    if (point && prev) km += distance(prev, point);
  });
  const days = rows.length
    ? (Date.parse(rows[0].date) - Date.parse(rows[rows.length - 1].date)) /
      86400000
    : 0;
  return { km: Math.round(km), days, stops };
}
export function rank(rows: Stop[]) {
  const grouped = new Map<string, Stop[]>();
  for (const r of rows) {
    if (!grouped.has(r.serial)) grouped.set(r.serial, []);
    grouped.get(r.serial)!.push(r);
  }
  return Array.from(grouped.values())
    .map((group) => {
      const { km, days } = journey(group);
      return {
        serial: group[0].serial,
        amount: group[0].amount,
        km,
        days,
        count: group.length,
      };
    })
    .sort((a, b) => b.km - a.km || b.count - a.count || b.days - a.days);
}
