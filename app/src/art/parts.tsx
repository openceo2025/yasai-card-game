/** Small reusable drawing parts shared by every illustration (100×100 coordinate space). */

export type Mood = "happy" | "joy" | "sad" | "surprised" | "sleepy" | "worried";

export function Face({ x, y, s = 1, mood = "happy", light = false }: { x: number; y: number; s?: number; mood?: Mood; light?: boolean }) {
  const eye = "#3b2418";
  const dx = 5.6 * s;
  const eyes =
    mood === "joy" || mood === "sleepy" ? (
      <>
        <path d={`M${x - dx - 2.4 * s} ${y + 0.6 * s} q${2.4 * s} ${-3 * s} ${4.8 * s} 0`} stroke={eye} strokeWidth={1.7 * s} fill="none" strokeLinecap="round" />
        <path d={`M${x + dx - 2.4 * s} ${y + 0.6 * s} q${2.4 * s} ${-3 * s} ${4.8 * s} 0`} stroke={eye} strokeWidth={1.7 * s} fill="none" strokeLinecap="round" />
      </>
    ) : (
      <>
        {light ? (
          <>
            <ellipse cx={x - dx} cy={y} rx={3.3 * s} ry={3.7 * s} fill="#fff" />
            <ellipse cx={x + dx} cy={y} rx={3.3 * s} ry={3.7 * s} fill="#fff" />
          </>
        ) : null}
        <ellipse cx={x - dx} cy={y} rx={2.2 * s} ry={2.7 * s} fill={eye} />
        <ellipse cx={x + dx} cy={y} rx={2.2 * s} ry={2.7 * s} fill={eye} />
        <circle cx={x - dx + 0.8 * s} cy={y - 1 * s} r={0.8 * s} fill="#fff" />
        <circle cx={x + dx + 0.8 * s} cy={y - 1 * s} r={0.8 * s} fill="#fff" />
      </>
    );
  const mouth =
    mood === "sad" || mood === "worried" ? (
      <path d={`M${x - 2.8 * s} ${y + 7 * s} q${2.8 * s} ${-3 * s} ${5.6 * s} 0`} stroke={eye} strokeWidth={1.5 * s} fill="none" strokeLinecap="round" />
    ) : mood === "surprised" ? (
      <ellipse cx={x} cy={y + 5.6 * s} rx={1.8 * s} ry={2.3 * s} fill={eye} />
    ) : mood === "joy" ? (
      <path d={`M${x - 3.4 * s} ${y + 3.6 * s} q${3.4 * s} ${6 * s} ${6.8 * s} 0 z`} fill="#b3412f" stroke={eye} strokeWidth={1 * s} strokeLinejoin="round" />
    ) : (
      <path d={`M${x - 2.8 * s} ${y + 3.8 * s} q${2.8 * s} ${3.4 * s} ${5.6 * s} 0`} stroke={eye} strokeWidth={1.5 * s} fill="none" strokeLinecap="round" />
    );
  const brows =
    mood === "worried" || mood === "sad" ? (
      <>
        <path d={`M${x - dx - 2.4 * s} ${y - 4.6 * s} l${4 * s} ${1.4 * s}`} stroke={eye} strokeWidth={1.1 * s} strokeLinecap="round" />
        <path d={`M${x + dx + 2.4 * s} ${y - 4.6 * s} l${-4 * s} ${1.4 * s}`} stroke={eye} strokeWidth={1.1 * s} strokeLinecap="round" />
      </>
    ) : null;
  return (
    <g className="face">
      <ellipse cx={x - 10 * s} cy={y + 4.4 * s} rx={3.3 * s} ry={2 * s} fill="#ff7f86" opacity={light ? 0.75 : 0.5} />
      <ellipse cx={x + 10 * s} cy={y + 4.4 * s} rx={3.3 * s} ry={2 * s} fill="#ff7f86" opacity={light ? 0.75 : 0.5} />
      {brows}
      {eyes}
      {mouth}
    </g>
  );
}

export function Shadow({ cx = 50, cy = 93, rx = 26 }: { cx?: number; cy?: number; rx?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={3.6} fill="#5a3b1f" opacity={0.13} />;
}

export function Shine({ cx, cy, rx = 7, ry = 4, rotate = -35 }: { cx: number; cy: number; rx?: number; ry?: number; rotate?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" opacity={0.45} transform={`rotate(${rotate} ${cx} ${cy})`} />;
}

/** A pointed leaf whose base sits at the origin and tip points up (negative y). */
export function Leaf({
  x,
  y,
  angle = 0,
  length = 30,
  width = 12,
  fill = "url(#g-leaf)",
  vein = true,
}: {
  x: number;
  y: number;
  angle?: number;
  length?: number;
  width?: number;
  fill?: string;
  vein?: boolean;
}) {
  const w = width;
  const l = length;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d={`M0 0 C${-w} ${-l * 0.2} ${-w} ${-l * 0.75} 0 ${-l} C${w} ${-l * 0.75} ${w} ${-l * 0.2} 0 0 Z`} fill={fill} stroke="#2f6b2b" strokeOpacity={0.35} strokeWidth={0.8} />
      {vein ? <path d={`M0 -1 Q${w * 0.1} ${-l * 0.5} 0 ${-l * 0.9}`} stroke="#fff" strokeOpacity={0.45} strokeWidth={0.9} fill="none" /> : null}
    </g>
  );
}

/** Scalloped round outline used for lettuce, clouds and badges. */
export function scallopPath(cx: number, cy: number, r: number, bumps: number, depth: number): string {
  const points: string[] = [];
  for (let i = 0; i < bumps; i += 1) {
    const a0 = (i / bumps) * Math.PI * 2;
    const a1 = ((i + 0.5) / bumps) * Math.PI * 2;
    const a2 = ((i + 1) / bumps) * Math.PI * 2;
    const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r];
    const c = [cx + Math.cos(a1) * (r + depth), cy + Math.sin(a1) * (r + depth)];
    const p2 = [cx + Math.cos(a2) * r, cy + Math.sin(a2) * r];
    if (i === 0) points.push(`M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}`);
    points.push(`Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`);
  }
  return `${points.join(" ")} Z`;
}

export function Sparkle({ x, y, s = 1, fill = "#ffd862" }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      d={`M${x} ${y - 6 * s} Q${x + 1 * s} ${y - 1 * s} ${x + 6 * s} ${y} Q${x + 1 * s} ${y + 1 * s} ${x} ${y + 6 * s} Q${x - 1 * s} ${y + 1 * s} ${x - 6 * s} ${y} Q${x - 1 * s} ${y - 1 * s} ${x} ${y - 6 * s} Z`}
      fill={fill}
    />
  );
}
