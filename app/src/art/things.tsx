import type { ReactNode } from "react";
import { Face, Leaf, Shadow, Shine, Sparkle } from "./parts";

/** Illustrations for pest, weather and material cards, keyed by card definition id. */
const things: Record<string, () => ReactNode> = {
  aphid: () => (
    <>
      <Leaf x={50} y={96} angle={0} length={80} width={40} fill="url(#g-leaf)" />
      {[
        [34, 48, 0.55],
        [66, 58, 0.5],
        [60, 34, 0.42],
      ].map(([x, y, s]) => (
        <g key={`${x}`} transform={`translate(${x} ${y}) scale(${s})`}>
          <ellipse cx="0" cy="0" rx="12" ry="15" fill="url(#g-aphid)" stroke="#6f9a33" strokeWidth="1.2" />
          <path d="M-5 -13 Q-10 -22 -14 -24 M5 -13 Q10 -22 14 -24" stroke="#6f9a33" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <circle cx="-4" cy="-3" r="1.8" fill="#3b2418" />
          <circle cx="4" cy="-3" r="1.8" fill="#3b2418" />
        </g>
      ))}
      <g transform="translate(46 64)">
        <ellipse cx="0" cy="0" rx="14" ry="17" fill="url(#g-aphid)" stroke="#6f9a33" strokeWidth="1.3" />
        <path d="M-6 -15 Q-12 -25 -17 -27 M6 -15 Q12 -25 17 -27" stroke="#6f9a33" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M-13 4 l-6 3 M-13 9 l-6 4 M13 4 l6 3 M13 9 l6 4" stroke="#6f9a33" strokeWidth="1.5" strokeLinecap="round" />
        <Face x={0} y={-2} s={0.75} mood="happy" />
      </g>
    </>
  ),
  cutworm: () => (
    <>
      <ellipse cx="50" cy="84" rx="40" ry="11" fill="url(#g-soil)" />
      <path d="M26 70 C26 44 60 36 72 54 C80 66 70 80 58 76" stroke="#b69a7c" strokeWidth="18" fill="none" strokeLinecap="round" />
      <path d="M26 70 C26 44 60 36 72 54 C80 66 70 80 58 76" stroke="#8f7258" strokeWidth="18" fill="none" strokeLinecap="round" strokeDasharray="2 7" opacity="0.5" />
      <circle cx="26" cy="72" r="11" fill="#9d8166" />
      <Face x={26} y={71} s={0.7} mood="happy" />
      <path d="M58 30 Q60 18 70 14 M58 30 Q56 20 48 18" stroke="#6aa84f" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  "el-nino": () => (
    <>
      <path d="M0 74 Q12 68 25 74 T50 74 T75 74 T100 74 L100 100 L0 100 Z" fill="#8fc8e8" />
      <path d="M0 82 Q12 76 25 82 T50 82 T75 82 T100 82 L100 100 L0 100 Z" fill="#f59a6b" opacity="0.8" />
      {[0, 40, 80, 120, 160, 200, 240, 280, 320].map((angle) => (
        <rect key={angle} x="48" y="8" width="4" height="10" rx="2" fill="#f7a53a" transform={`rotate(${angle} 50 40)`} />
      ))}
      <circle cx="50" cy="40" r="20" fill="url(#g-sun)" />
      <Face x={50} y={40} s={0.95} mood="worried" />
      <path d="M69 30 q3 5 0 7 q-3 -2 0 -7 Z" fill="#8fd0f0" />
    </>
  ),
  "long-rain": () => (
    <>
      {[
        [26, 70],
        [40, 82],
        [56, 72],
        [70, 84],
        [34, 92],
        [62, 94],
        [78, 68],
      ].map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M${x} ${y - 8} q-4 7 0 9 q4 -2 0 -9 Z`} fill="#7fbde6" />
      ))}
      <path d="M22 52 C12 52 10 38 22 36 C22 24 38 18 46 26 C52 14 74 16 76 32 C90 30 92 52 78 52 Z" fill="url(#g-cloud-gray)" />
      <Face x={50} y={40} s={1} mood="sad" />
    </>
  ),
  typhoon: () => (
    <>
      <circle cx="50" cy="50" r="36" fill="#dbe8f2" />
      <path d="M50 50 m-4 0 a4 4 0 1 1 8 0 a10 10 0 1 1 -20 0 a18 18 0 1 1 36 0 a26 26 0 1 1 -52 0" stroke="#6c93b8" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="50" r="12" fill="#fff" />
      <Face x={50} y={49} s={0.8} mood="surprised" />
      <path d="M8 20 q10 -4 20 0 M72 86 q10 -4 20 0 M6 80 q8 -3 14 0" stroke="#9ab8d2" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </>
  ),
  ladybug: () => (
    <>
      <Leaf x={50} y={98} angle={0} length={70} width={42} fill="url(#g-leaf)" vein={false} />
      <g transform="translate(50 56)">
        <path d="M-9 -22 Q-16 -32 -20 -32 M9 -22 Q16 -32 20 -32" stroke="#2e231f" strokeWidth="2" fill="none" strokeLinecap="round" />
        <circle cx="0" cy="-18" r="11" fill="#2e231f" />
        <ellipse cx="0" cy="4" rx="26" ry="23" fill="url(#g-ladybug)" stroke="#8b1d17" strokeOpacity="0.4" />
        <path d="M0 -18 L0 27" stroke="#2e231f" strokeWidth="2" />
        {[
          [-13, -4, 4.5],
          [13, -4, 4.5],
          [-15, 12, 4],
          [15, 12, 4],
          [-6, 20, 3.5],
          [6, 20, 3.5],
        ].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#2e231f" />
        ))}
        <Shine cx={-12} cy={-8} rx={6} ry={3} />
        <circle cx="-4.5" cy="-19" r="3.2" fill="#fff" />
        <circle cx="4.5" cy="-19" r="3.2" fill="#fff" />
        <circle cx="-4" cy="-18.5" r="1.7" fill="#2e231f" />
        <circle cx="5" cy="-18.5" r="1.7" fill="#2e231f" />
      </g>
    </>
  ),
  compost: () => (
    <>
      <Shadow rx={34} />
      <path d="M14 88 C10 76 24 70 34 72 C40 64 58 64 64 72 C76 70 90 76 86 88 Z" fill="url(#g-soil)" />
      <path d="M28 30 C26 20 74 20 72 30 L78 80 C78 88 22 88 22 80 Z" fill="url(#g-sack)" stroke="#a37d45" strokeWidth="1.4" />
      <path d="M30 30 C40 36 60 36 70 30" stroke="#a37d45" strokeWidth="2" fill="none" />
      <path d="M40 24 q10 -8 20 0" stroke="#a37d45" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <rect x="32" y="46" width="36" height="22" rx="5" fill="#fffaf0" stroke="#c9a46a" />
      <text x="50" y="62" textAnchor="middle" fontSize="11" fontWeight="900" fill="#7a5134" fontFamily="'Zen Maru Gothic', sans-serif">
        たい肥
      </text>
      <path d="M72 70 Q78 60 86 58 M78 64 Q84 64 88 68" stroke="#6aa84f" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </>
  ),
  tunnel: () => (
    <>
      <rect x="6" y="80" width="88" height="12" rx="6" fill="url(#g-soil)" />
      {[24, 42, 60, 76].map((x) => (
        <g key={x} transform={`translate(${x} 80) scale(0.55)`}>
          <path d="M0 0 Q-1 -12 0 -18" stroke="#5c9c46" strokeWidth="4" fill="none" />
          <path d="M0 -14 C-8 -14 -14 -20 -14 -26 C-6 -26 0 -20 0 -14 Z M0 -14 C8 -14 14 -20 14 -26 C6 -26 0 -20 0 -14 Z" fill="url(#g-leaf)" />
        </g>
      ))}
      <path d="M10 84 C10 30 90 30 90 84" fill="url(#g-film)" stroke="#9bc3d4" strokeWidth="2" />
      {[26, 50, 74].map((x) => (
        <path key={x} d={`M${x} 84 C${x - 2} 50 ${x + 2} 42 ${x} 36`} stroke="#c8dfe8" strokeWidth="1.4" fill="none" opacity="0.8" />
      ))}
      <path d="M22 50 Q34 38 46 36" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.9" />
    </>
  ),
  mulch: () => (
    <>
      <rect x="6" y="66" width="88" height="24" rx="10" fill="url(#g-soil)" />
      {Array.from({ length: 16 }, (_, index) => (
        <path
          key={index}
          d={`M${8 + index * 5.4} ${70 + (index % 3) * 3} l${14 - (index % 4) * 4} ${6 - (index % 2) * 10}`}
          stroke={index % 2 ? "#f3d27a" : "#e2b857"}
          strokeWidth="3"
          strokeLinecap="round"
        />
      ))}
      <path d="M50 70 Q49 50 50 38" stroke="#5c9c46" strokeWidth="4" fill="none" strokeLinecap="round" />
      <Leaf x={50} y={52} angle={-55} length={22} width={10} />
      <Leaf x={50} y={46} angle={55} length={22} width={10} />
      <Leaf x={50} y={40} angle={0} length={16} width={8} />
    </>
  ),
  "support-net": () => (
    <>
      <rect x="12" y="84" width="76" height="8" rx="4" fill="url(#g-soil)" />
      <rect x="16" y="14" width="68" height="72" fill="url(#p-net)" />
      <rect x="14" y="10" width="4" height="78" rx="2" fill="#c49a64" />
      <rect x="82" y="10" width="4" height="78" rx="2" fill="#c49a64" />
      <path d="M40 86 C30 70 56 60 42 46 C30 34 56 26 50 14" stroke="#5c9c46" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Leaf x={36} y={70} angle={-60} length={14} width={7} />
      <Leaf x={46} y={56} angle={50} length={14} width={7} />
      <Leaf x={38} y={40} angle={-50} length={13} width={6} />
      <g transform="translate(62 44)">
        {[0, 72, 144, 216, 288].map((angle) => (
          <ellipse key={angle} cx="0" cy="-4.5" rx="3" ry="4.5" fill="#ffd84a" transform={`rotate(${angle})`} />
        ))}
        <circle r="2.2" fill="#f2a92a" />
      </g>
      <path d="M58 86 C66 72 58 62 66 52" stroke="#5c9c46" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </>
  ),
  "hand-pollination": () => (
    <>
      <path d="M40 96 Q40 70 38 56" stroke="#5c9c46" strokeWidth="4" fill="none" strokeLinecap="round" />
      <Leaf x={39} y={80} angle={-60} length={20} width={9} />
      <g transform="translate(38 44)">
        {[0, 72, 144, 216, 288].map((angle) => (
          <ellipse key={angle} cx="0" cy="-10" rx="7" ry="11" fill="#ffe066" stroke="#e7b32e" strokeWidth="0.8" transform={`rotate(${angle})`} />
        ))}
        <circle r="6" fill="#f2a92a" />
        {[0, 90, 180, 270].map((angle) => (
          <circle key={angle} cx="0" cy="-3" r="1.2" fill="#fff4b0" transform={`rotate(${angle})`} />
        ))}
      </g>
      <g transform="translate(70 36) rotate(40)">
        <rect x="-3" y="0" width="6" height="44" rx="3" fill="#d8a263" />
        <rect x="-4" y="-4" width="8" height="8" rx="1.5" fill="#b9bec6" />
        <path d="M-4 -4 C-5 -12 -2 -18 0 -20 C2 -18 5 -12 4 -4 Z" fill="#f4d9a6" />
        <path d="M-1 -16 C0 -19 1 -19 1 -16" stroke="#f2a92a" strokeWidth="3" />
      </g>
      <Sparkle x={58} y={24} s={0.8} />
      <Sparkle x={18} y={30} s={0.6} />
    </>
  ),
  "spring-cover": () => (
    <>
      <rect x="6" y="78" width="88" height="14" rx="7" fill="url(#g-soil)" />
      {[22, 40, 58, 76].map((x) => (
        <g key={x} transform={`translate(${x} 78) scale(0.5)`}>
          <path d="M0 0 Q-1 -10 0 -16" stroke="#5c9c46" strokeWidth="4" fill="none" />
          <path d="M0 -12 C-8 -12 -14 -18 -14 -24 C-6 -24 0 -18 0 -12 Z M0 -12 C8 -12 14 -18 14 -24 C6 -24 0 -18 0 -12 Z" fill="url(#g-leaf)" />
        </g>
      ))}
      <path d="M8 80 C16 62 28 62 36 70 C44 60 56 60 64 70 C72 62 86 62 92 80 Z" fill="#fbfbf7" opacity="0.9" stroke="#e1e3de" />
      {[
        [20, 28],
        [74, 22],
        [48, 36],
      ].map(([x, y]) => (
        <g key={`${x}`} transform={`translate(${x} ${y})`}>
          {[0, 72, 144, 216, 288].map((angle) => (
            <ellipse key={angle} cx="0" cy="-4" rx="3" ry="4.2" fill="#ffc6d3" transform={`rotate(${angle})`} />
          ))}
          <circle r="1.8" fill="#f7a8b8" />
        </g>
      ))}
    </>
  ),
  "autumn-cover": () => (
    <>
      <rect x="6" y="80" width="88" height="12" rx="6" fill="url(#g-soil)" />
      <path d="M44 80 Q43 64 44 58 M58 80 Q59 66 58 60" stroke="#5c9c46" strokeWidth="3" fill="none" />
      <Leaf x={44} y={66} angle={-40} length={16} width={8} fill="url(#g-leaf-dark)" />
      <Leaf x={58} y={68} angle={40} length={16} width={8} fill="url(#g-leaf-dark)" />
      <path d="M10 84 C10 34 90 34 90 84 Z" fill="url(#p-net)" stroke="#5f9a4f" strokeWidth="2" />
      <path d="M10 84 C10 34 90 34 90 84" fill="#e8f5dc" opacity="0.35" />
      <g transform="translate(76 26) rotate(20)">
        <path d="M0 -12 L3 -4 L11 -6 L6 1 L12 6 L3 5 L0 12 L-3 5 L-12 6 L-6 1 L-11 -6 L-3 -4 Z" fill="#f08a3c" stroke="#c8622a" strokeWidth="0.8" strokeLinejoin="round" />
      </g>
      <g transform="translate(22 30) rotate(-20) scale(0.7)">
        <path d="M0 -12 L3 -4 L11 -6 L6 1 L12 6 L3 5 L0 12 L-3 5 L-12 6 L-6 1 L-11 -6 L-3 -4 Z" fill="#e8b53c" />
      </g>
    </>
  ),
};

export function ThingIcon({ id, className }: { id: string; className?: string }) {
  const draw = things[id];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {draw ? draw() : null}
    </svg>
  );
}
