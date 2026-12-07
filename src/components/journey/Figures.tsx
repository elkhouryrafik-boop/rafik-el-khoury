/**
 * Drawing-layer figures laid over the film, one per beat. Each is drawn in a 240 x 160 design space
 * and scaled to the free area beside the text card. Red accent only, fills at 10 % or less.
 *
 * Timing: elements marked data-d="start,len" draw in like a pen line (stroke-dashoffset) as the beat's
 * local scroll position u passes start..start+len. Elements marked data-f="start" fade in at start.
 * Both are pure functions of scroll, so they reverse with it and hold still in between.
 */
export const FIG_W = 240;
export const FIG_H = 160;

type DrawProps = { d: string; at: [number, number]; faint?: boolean; fill?: boolean; bold?: boolean };

function Line({ d, at, faint, fill, bold }: DrawProps) {
  return (
    <path
      d={d}
      pathLength={1}
      data-d={at.join(",")}
      className={`jy-d${faint ? " jy-faint" : ""}${fill ? " jy-wash" : ""}${bold ? " jy-bold" : ""}`}
    />
  );
}

function Label({ x, y, at, anchor = "middle", children }: { x: number; y: number; at: number; anchor?: "start" | "middle" | "end"; children: React.ReactNode }) {
  return (
    <text x={x} y={y} textAnchor={anchor} data-f={at} className="jy-figtext">
      {children}
    </text>
  );
}

/* ---------- stop 1: dimension line carrying the education timeline ---------- */
const T0 = 2018.5;
const T1 = 2026.9;
const tx = (year: number) => 12 + ((year - T0) / (T1 - T0)) * 216;

function Timeline() {
  const spans: { a: number; b: number; name: string; years: string; below?: boolean }[] = [
    { a: 2018.8, b: 2022.45, name: "Loughborough", years: "2018 to 2022" },
    { a: 2023.7, b: 2024.7, name: "Dundee", years: "2023 to 2024", below: true },
    { a: 2025.8, b: 2026.55, name: "IAAC + EADA", years: "2025 to 2026" },
  ];
  const y = 84;
  return (
    <>
      <Line d={`M12,${y} L228,${y}`} at={[0.04, 0.3]} />
      <Line d={`M12,${y - 7} L12,${y + 7} M228,${y - 7} L228,${y + 7}`} at={[0.04, 0.1]} />
      {spans.map((s, i) => {
        const x1 = tx(s.a);
        const x2 = tx(s.b);
        const at = 0.24 + i * 0.14;
        const dir = s.below ? 1 : -1;
        const ly = y + dir * 24;
        return (
          <g key={s.name}>
            <Line d={`M${x1},${y - 6} L${x1},${y + 6} M${x2},${y - 6} L${x2},${y + 6}`} at={[at, 0.1]} />
            <Line d={`M${x1},${y} L${x2},${y}`} at={[at, 0.12]} bold />
            <Line d={`M${(x1 + x2) / 2},${y + dir * 6} L${(x1 + x2) / 2},${y + dir * 14}`} at={[at + 0.06, 0.08]} faint />
            <Label x={(x1 + x2) / 2} y={ly} at={at + 0.1}>
              {s.name}
            </Label>
            <Label x={(x1 + x2) / 2} y={ly + 10} at={at + 0.1}>
              {s.years}
            </Label>
          </g>
        );
      })}
      <Line d={`M${tx(2026.65)},${y} L${tx(2026.65)},${y + 36}`} at={[0.7, 0.08]} faint />
      <Label x={228} y={y + 48} at={0.78} anchor="end">
        RELK
      </Label>
      <Label x={228} y={y + 58} at={0.78} anchor="end">
        2026 to now
      </Label>
    </>
  );
}

export const FIGURES = { timeline: Timeline };
