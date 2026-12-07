import type { Card } from "@engine/cards";
import { useId } from "react";
import { CropIcon, CropShape } from "./crops";
import { Face, Leaf, Sparkle, scallopPath, type Mood } from "./parts";
import { ThingIcon } from "./things";

export type Season = "winter" | "spring" | "summer" | "autumn";

const seasonPalette: Record<Season, { skyTop: string; skyBottom: string; far: string; near: string; ground: string; accent: string }> = {
  spring: { skyTop: "#a9d8f0", skyBottom: "#f4f7e6", far: "#c7e3a3", near: "#9fd07a", ground: "#b9df8e", accent: "#ffc2d1" },
  summer: { skyTop: "#7cc7ee", skyBottom: "#e3f4f7", far: "#a8d88a", near: "#74b95a", ground: "#98cf6c", accent: "#ffe16a" },
  autumn: { skyTop: "#f3c69a", skyBottom: "#fbf0dc", far: "#e0c285", near: "#c7a45e", ground: "#d9c081", accent: "#f08a3c" },
  winter: { skyTop: "#bcd3e6", skyBottom: "#f1f4f4", far: "#dfe7e4", near: "#c9d9cf", ground: "#e9eeea", accent: "#ffffff" },
};

export function seasonOf(month: number): Season {
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

export const seasonLabel: Record<Season, string> = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity="0.95">
      <path d="M0 16 C-12 16 -12 2 0 2 C2 -8 18 -10 22 0 C30 -6 44 0 40 10 C48 12 46 16 40 16 Z" fill="#fff" />
    </g>
  );
}

function Flower({ x, y, color, s = 1 }: { x: number; y: number; color: string; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cx="0" cy="-3.2" rx="2.4" ry="3.4" fill={color} transform={`rotate(${angle})`} />
      ))}
      <circle r="1.6" fill="#f6b73c" />
    </g>
  );
}

/** Wide farm landscape used behind the title and in the game header. */
export function Landscape({ season = "spring", className, detailed = true }: { season?: Season; className?: string; detailed?: boolean }) {
  const p = seasonPalette[season];
  const skyId = `sky-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const flowerColors = season === "autumn" ? ["#f08a3c", "#e8b53c", "#fff"] : season === "winter" ? ["#fff", "#dfe9f2", "#fff"] : ["#ffc2d1", "#fff", "#ffe16a"];
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.skyTop} />
          <stop offset="1" stopColor={p.skyBottom} />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#${skyId})`} />
      <g transform="translate(330 58)">
        {Array.from({ length: 10 }, (_, index) => (
          <rect key={index} x="-2.5" y="-40" width="5" height="12" rx="2.5" fill="#ffd661" opacity="0.8" transform={`rotate(${index * 36})`} />
        ))}
        <circle r="24" fill="url(#g-sun)" />
        <Face x={0} y={0} s={1.1} mood="happy" />
      </g>
      <Cloud x={40} y={40} s={1.2} />
      <Cloud x={200} y={24} s={0.9} />
      {detailed ? <Cloud x={120} y={78} s={0.7} /> : null}
      <path d="M0 170 C60 120 120 140 170 150 C230 110 300 120 400 150 L400 300 L0 300 Z" fill={p.far} />
      {detailed ? (
        <g transform="translate(250 118)">
          <rect x="0" y="12" width="36" height="24" fill="#fff8ee" />
          <path d="M-4 14 L18 -4 L40 14 Z" fill="#d86a52" />
          <rect x="14" y="22" width="8" height="14" fill="#b98651" />
          <rect x="4" y="18" width="7" height="6" fill="#9fd4ee" />
          <rect x="26" y="18" width="7" height="6" fill="#9fd4ee" />
        </g>
      ) : null}
      <path d="M0 200 C80 170 150 190 220 180 C290 170 340 180 400 176 L400 300 L0 300 Z" fill={p.near} />
      <g stroke="#fffdf6" strokeWidth="3" strokeLinecap="round">
        <path d="M0 196 L400 180" strokeWidth="2.4" />
        <path d="M0 206 L400 190" strokeWidth="2.4" />
        {Array.from({ length: 21 }, (_, index) => (
          <path key={index} d={`M${index * 20} ${200 - index * 0.8} l0 -16`} />
        ))}
      </g>
      <path d="M0 230 C100 214 300 214 400 226 L400 300 L0 300 Z" fill={p.ground} />
      {detailed
        ? Array.from({ length: 18 }, (_, index) => (
            <Flower key={index} x={12 + index * 22 + (index % 3) * 4} y={244 + (index % 4) * 12} color={flowerColors[index % 3]} s={1 + (index % 2) * 0.3} />
          ))
        : null}
    </svg>
  );
}

/** たねまる: the sprout mascot that coaches the player. */
export function Mascot({ mood = "happy", className }: { mood?: Mood; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <ellipse cx="50" cy="94" rx="24" ry="4" fill="#5a3b1f" opacity="0.13" />
      <path d="M50 34 Q49 24 50 16" stroke="#5c9c46" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M50 20 C40 20 30 14 28 4 C38 2 48 8 50 20 Z" fill="url(#g-leaf)" />
      <path d="M50 20 C60 20 70 14 72 4 C62 2 52 8 50 20 Z" fill="url(#g-leaf)" />
      <path d="M50 30 C74 30 84 48 82 66 C80 84 66 94 50 94 C34 94 20 84 18 66 C16 48 26 30 50 30 Z" fill="#dff2b8" stroke="#8fbf5c" strokeWidth="2" />
      <ellipse cx="38" cy="46" rx="8" ry="5" fill="#fff" opacity="0.6" transform="rotate(-30 38 46)" />
      <Face x={50} y={62} s={1.25} mood={mood} />
    </svg>
  );
}

export function Bird({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path d="M22 60 C22 38 40 28 58 32 C72 22 88 30 84 44 L94 46 L84 52 C84 72 66 82 48 80 C34 79 22 72 22 60 Z" fill="#8cc9ec" stroke="#5a9fcb" strokeWidth="1.5" />
      <path d="M36 58 C44 48 60 50 64 62 C56 70 42 70 36 58 Z" fill="#fff" opacity="0.85" />
      <path d="M10 56 L24 52 L22 64 Z" fill="#6fb2dc" />
      <circle cx="68" cy="42" r="3" fill="#3b2418" />
      <circle cx="69" cy="41" r="1" fill="#fff" />
      <ellipse cx="72" cy="50" rx="4" ry="2.2" fill="#ff8f8f" opacity="0.6" />
    </svg>
  );
}

export function CardBack({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 140" className={className} aria-hidden="true" preserveAspectRatio="none">
      <rect x="0" y="0" width="100" height="140" rx="10" fill="#9cbf87" />
      <rect x="5" y="5" width="90" height="130" rx="7" fill="#f7f2df" />
      <rect x="9" y="9" width="82" height="122" rx="5" fill="none" stroke="#9cbf87" strokeWidth="1.2" strokeDasharray="3 2" />
      <path d={scallopPath(50, 64, 24, 12, 3)} fill="#e1efcf" stroke="#9cbf87" />
      <path d="M50 78 Q49 66 50 58" stroke="#5c9c46" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M50 62 C42 62 34 57 32 48 C41 47 48 52 50 62 Z" fill="url(#g-leaf)" />
      <path d="M50 62 C58 62 66 57 68 48 C59 47 52 52 50 62 Z" fill="url(#g-leaf)" />
      <Leaf x={18} y={30} angle={-30} length={10} width={5} vein={false} />
      <Leaf x={82} y={110} angle={150} length={10} width={5} vein={false} />
      <Sparkle x={24} y={112} s={0.6} fill="#e8c56b" />
      <Sparkle x={78} y={28} s={0.6} fill="#e8c56b" />
      <text x="50" y="108" textAnchor="middle" fontSize="9" fontWeight="900" fill="#6d8f58" fontFamily="'Zen Maru Gothic', sans-serif">
        やさいカード
      </text>
    </svg>
  );
}

/** Picks the right illustration for any card in the deck. */
export function CardArt({ card, className, mood }: { card: Pick<Card, "id" | "type" | "crop">; className?: string; mood?: Mood }) {
  if ((card.type === "seed" || card.type === "seedling" || card.type === "harvest") && card.crop) {
    if (card.type === "seed") return <SeedPacketArt crop={card.crop} className={className} />;
    if (card.type === "seedling") return <SeedlingPotArt crop={card.crop} className={className} />;
    return <CropIcon crop={card.crop} className={className} mood={mood ?? "joy"} />;
  }
  return <ThingIcon id={card.id} className={className} />;
}

/** Seed cards: a little seed packet with the crop printed on it. */
function SeedPacketArt({ crop, className }: { crop: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <ellipse cx="50" cy="94" rx="24" ry="3.4" fill="#5a3b1f" opacity="0.12" />
      <g transform="rotate(-6 50 52)">
        <path d="M24 16 L76 16 L78 88 L22 88 Z" fill="#fffaf0" stroke="#d9c49a" strokeWidth="1.4" />
        <path d="M24 16 L76 16 L76 24 L24 24 Z" fill="#9cc97a" />
        <path d="M24 24 l4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4" stroke="#fffaf0" strokeWidth="1.4" fill="none" />
        <svg x="28" y="28" width="44" height="44" viewBox="0 0 100 100">
          <CropShape crop={crop} />
        </svg>
        <rect x="30" y="74" width="40" height="7" rx="3.5" fill="#f3e6c4" />
      </g>
      {[
        [80, 80],
        [86, 72],
        [74, 90],
      ].map(([x, y]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="3" ry="2" fill="#b8905a" transform={`rotate(30 ${x} ${y})`} />
      ))}
    </svg>
  );
}

/** Seedling cards: a young plant in a terracotta pot. */
function SeedlingPotArt({ crop, className }: { crop: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <ellipse cx="50" cy="95" rx="24" ry="3.4" fill="#5a3b1f" opacity="0.12" />
      <path d="M50 66 Q48 46 51 26" stroke="#5c9c46" strokeWidth="4" fill="none" strokeLinecap="round" />
      <Leaf x={50} y={58} angle={-55} length={22} width={10} />
      <Leaf x={50} y={50} angle={52} length={22} width={10} />
      <Leaf x={51} y={38} angle={-40} length={18} width={8} />
      <Leaf x={51} y={32} angle={36} length={16} width={8} />
      <circle cx="74" cy="25" r="20" fill="#fffdf6" stroke="#e8d6ae" strokeWidth="1.5" />
      <circle cx="60" cy="44" r="3" fill="#fffdf6" stroke="#e8d6ae" strokeWidth="1.2" />
      <circle cx="56" cy="51" r="1.8" fill="#fffdf6" stroke="#e8d6ae" strokeWidth="1" />
      <svg x="58" y="9" width="32" height="32" viewBox="0 0 100 100">
        <CropShape crop={crop} />
      </svg>
      <path d="M28 64 L72 64 L66 94 L34 94 Z" fill="#d9855a" />
      <rect x="25" y="60" width="50" height="9" rx="3" fill="#e79a6e" />
      <ellipse cx="50" cy="62" rx="20" ry="2.4" fill="#6b4630" />
      <Face x={50} y={80} s={0.7} mood="happy" />
    </svg>
  );
}
