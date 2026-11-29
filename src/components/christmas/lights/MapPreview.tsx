import type { LatLng } from "@/domain/christmas/lights/model";

/**
 * **A preview of the lights map made from the map's own pins** (M1179): where
 * displays really are around a town, drawn as glowing points on a night
 * canvas, so the card says what the map holds before anyone opens it. No tile
 * service and no key: the points are the community pins, projected flat, and
 * the picture says nothing the pins do not.
 */
const W = 640;
const H = 320;
const PAD = 28;

export function MapPreview({
  centre,
  points,
  label,
  radiusKm = 12,
}: {
  readonly centre: LatLng;
  readonly points: readonly LatLng[];
  readonly label: string;
  readonly radiusKm?: number;
}) {
  const kx = Math.cos((centre.lat * Math.PI) / 180) * 111.32;
  const ky = 110.54;
  const scale =
    Math.min((W - PAD * 2) / 2, ((H - PAD * 2) / 2) * (W / H)) / radiusKm;
  const xy = (p: LatLng) => ({
    x: W / 2 + (p.lng - centre.lng) * kx * scale,
    y: H / 2 - (p.lat - centre.lat) * ky * scale,
  });
  const dots = points
    .map(xy)
    .filter(
      (d) =>
        d.x > PAD / 2 &&
        d.x < W - PAD / 2 &&
        d.y > PAD / 2 &&
        d.y < H - PAD / 2,
    )
    .slice(0, 80);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
      className="absolute inset-0 h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      data-testid="lights-map-preview"
    >
      <defs>
        <radialGradient id="mp-glow">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0b2a4a" />
          <stop offset="100%" stopColor="#10202f" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#mp-sky)" />
      {/* a faint street grid, so it reads as a map and not a sky */}
      {Array.from({ length: 9 }, (_, i) => (
        <line
          key={`v${i}`}
          x1={(W / 8) * i}
          y1={0}
          x2={(W / 8) * i + 40}
          y2={H}
          stroke="#7fa6c9"
          strokeOpacity="0.12"
        />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <line
          key={`h${i}`}
          x1={0}
          y1={(H / 5) * i}
          x2={W}
          y2={(H / 5) * i - 24}
          stroke="#7fa6c9"
          strokeOpacity="0.12"
        />
      ))}
      <circle
        cx={W / 2}
        cy={H / 2}
        r={radiusKm * scale * 0.55}
        fill="none"
        stroke="#7fa6c9"
        strokeOpacity="0.18"
        strokeDasharray="4 6"
      />
      {dots.map((d, i) => (
        <g key={i}>
          <circle cx={d.x} cy={d.y} r={13} fill="url(#mp-glow)" />
          <circle
            cx={d.x}
            cy={d.y}
            r={3}
            fill={i % 3 === 0 ? "#ff8a8a" : i % 3 === 1 ? "#ffe8b0" : "#a8e1ff"}
          />
        </g>
      ))}
      <circle
        cx={W / 2}
        cy={H / 2}
        r={6}
        fill="#fff"
        stroke="#0b2a4a"
        strokeWidth={3}
      />
    </svg>
  );
}
