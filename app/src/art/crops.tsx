import type { ReactNode } from "react";
import { Face, Leaf, Shadow, Shine, scallopPath, type Mood } from "./parts";

export type CropKey =
  | "トマト"
  | "トウモロコシ"
  | "エダマメ"
  | "バジル"
  | "コマツナ"
  | "リーフレタス"
  | "カブ"
  | "ダイコン"
  | "ニンジン"
  | "ホウレンソウ"
  | "キュウリ"
  | "ナス"
  | "ピーマン"
  | "スイカ"
  | "タマネギ"
  | "ソラマメ"
  | "エンドウ"
  | "イチゴ";

type Draw = (mood: Mood) => ReactNode;

const tomato: Draw = (mood) => (
  <>
    <Shadow />
    <circle cx="50" cy="60" r="31" fill="url(#g-tomato)" />
    <path d="M30 48 Q50 38 70 48" stroke="#b3342a" strokeOpacity="0.18" strokeWidth="2" fill="none" />
    <Shine cx={36} cy={47} rx={8} ry={4.5} />
    <path
      d="M50 34 C44 29 35 29 29 33 C35 35 40 36 43 38 C40 41 37 45 36 50 C41 46 46 42 50 40 C54 42 59 46 64 50 C63 45 60 41 57 38 C60 36 65 35 71 33 C65 29 56 29 50 34 Z"
      fill="url(#g-leaf)"
      stroke="#2f6b2b"
      strokeOpacity="0.4"
      strokeWidth="1"
      strokeLinejoin="round"
    />
    <path d="M50 35 Q51 25 57 20" stroke="#4d8a38" strokeWidth="3.6" fill="none" strokeLinecap="round" />
    <Face x={50} y={63} s={1.15} mood={mood} />
  </>
);

const corn: Draw = (mood) => (
  <>
    <Shadow rx={20} />
    <path d="M50 94 C28 84 20 58 29 30 C34 55 42 72 50 80 Z" fill="url(#g-husk)" />
    <path d="M50 94 C72 84 80 58 71 30 C66 55 58 72 50 80 Z" fill="url(#g-husk)" />
    <ellipse cx="50" cy="48" rx="18" ry="34" fill="url(#g-corn)" />
    <ellipse cx="50" cy="48" rx="18" ry="34" fill="url(#p-kernel)" opacity="0.85" />
    <Shine cx={43} cy={32} rx={4} ry={9} rotate={10} />
    <path d="M50 95 C35 90 29 74 32 57 C39 71 46 79 57 83 C55 89 53 93 50 95 Z" fill="#8cc466" stroke="#4f8a3a" strokeOpacity="0.4" />
    <path d="M50 95 C62 90 68 76 67 62 C62 73 57 80 50 84 Z" fill="#a8d67c" />
    <path d="M50 15 C48 9 44 7 41 5 M50 15 C52 8 56 6 59 4 M50 15 C50 9 50 6 51 2" stroke="#c78d45" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <Face x={50} y={50} s={1} mood={mood} />
  </>
);

const edamame: Draw = (mood) => (
  <>
    <Shadow />
    <g transform="rotate(-18 50 50) translate(2 -8)">
      <path
        d="M20 60 C20 50 30 45 38 47 C44 40 56 40 62 45 C70 40 82 44 82 54 C82 63 73 67 66 65 C60 71 48 71 42 65 C34 70 20 68 20 60 Z"
        fill="#9bc964"
        stroke="#5b9a38"
        strokeWidth="1"
      />
    </g>
    <path
      d="M16 66 C16 54 28 48 37 50 C43 42 57 42 63 48 C71 42 86 46 86 58 C86 68 76 73 67 70 C61 77 47 77 41 70 C32 76 16 75 16 66 Z"
      fill="url(#g-edamame)"
      stroke="#5b9a38"
      strokeWidth="1.2"
    />
    <ellipse cx="30" cy="57" rx="5" ry="2.5" fill="#fff" opacity="0.4" />
    <ellipse cx="50" cy="52" rx="6" ry="2.5" fill="#fff" opacity="0.4" />
    <ellipse cx="72" cy="55" rx="5" ry="2.5" fill="#fff" opacity="0.4" />
    <path d="M16 64 C10 60 8 54 11 49" stroke="#5b9a38" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <Face x={51} y={61} s={0.95} mood={mood} />
  </>
);

const basil: Draw = (mood) => (
  <>
    <Shadow rx={22} />
    <Leaf x={50} y={86} angle={-62} length={34} width={14} fill="url(#g-basil)" />
    <Leaf x={50} y={86} angle={62} length={34} width={14} fill="url(#g-basil)" />
    <Leaf x={50} y={84} angle={-28} length={44} width={17} fill="url(#g-basil)" />
    <Leaf x={50} y={84} angle={28} length={44} width={17} fill="url(#g-basil)" />
    <Leaf x={50} y={88} angle={0} length={58} width={22} fill="url(#g-basil)" />
    <Face x={50} y={58} s={0.95} mood={mood} />
  </>
);

const komatsuna: Draw = (mood) => (
  <>
    <Shadow rx={20} />
    {[-28, 28, 0].map((angle) => (
      <g key={angle} transform={`translate(50 92) rotate(${angle})`}>
        <path d="M0 0 L0 -30" stroke="#bfe096" strokeWidth="6" strokeLinecap="round" />
        <path d="M0 -24 C-15 -30 -17 -60 0 -72 C17 -60 15 -30 0 -24 Z" fill="url(#g-leaf-dark)" stroke="#2f6b2b" strokeOpacity="0.35" />
        <path d="M0 -26 L0 -66" stroke="#cfe9a8" strokeWidth="1.3" opacity="0.8" />
      </g>
    ))}
    <Face x={50} y={46} s={0.85} mood={mood} />
  </>
);

const lettuce: Draw = (mood) => (
  <>
    <Shadow rx={30} />
    <path d={scallopPath(50, 62, 30, 14, 5)} fill="#8fcc5a" stroke="#4f8f3a" strokeOpacity="0.4" />
    <path d={scallopPath(50, 60, 23, 12, 4.5)} fill="#b6e27c" stroke="#5f9f45" strokeOpacity="0.35" />
    <path d={scallopPath(50, 58, 15, 10, 3.5)} fill="#dcf3a6" />
    <path d="M50 76 L50 52 M50 70 L38 60 M50 70 L62 60" stroke="#f3fbe0" strokeWidth="1.2" opacity="0.8" fill="none" />
    <Face x={50} y={58} s={0.95} mood={mood} />
  </>
);

const turnip: Draw = (mood) => (
  <>
    <Shadow rx={20} />
    {[-30, 30, 0].map((angle) => (
      <g key={angle} transform={`translate(50 44) rotate(${angle})`}>
        <path d="M0 0 L0 -18" stroke="#b7dc8e" strokeWidth="4" strokeLinecap="round" />
        <path d="M0 -14 C-10 -18 -12 -36 0 -42 C12 -36 10 -18 0 -14 Z" fill="url(#g-leaf)" />
      </g>
    ))}
    <path d="M50 86 Q49 94 53 99" stroke="#dcd6c3" strokeWidth="2" fill="none" strokeLinecap="round" />
    <circle cx="50" cy="65" r="24" fill="url(#g-root)" stroke="#d2cbb3" strokeWidth="1" />
    <path d="M36 50 Q50 43 64 50" stroke="#b9d98f" strokeWidth="3" fill="none" opacity="0.6" />
    <Face x={50} y={67} s={1} mood={mood} />
  </>
);

const daikon: Draw = (mood) => (
  <>
    <Shadow rx={16} cy={96} />
    {[-24, -8, 8, 24].map((angle) => (
      <g key={angle} transform={`translate(50 34) rotate(${angle})`}>
        <path d="M0 0 L0 -12" stroke="#a9d27c" strokeWidth="3" strokeLinecap="round" />
        <path d="M0 -8 C-9 -12 -10 -28 0 -32 C10 -28 9 -12 0 -8 Z" fill="url(#g-leaf-dark)" />
      </g>
    ))}
    <path d="M35 38 C35 30 65 30 65 38 C65 60 58 84 50 97 C42 84 35 60 35 38 Z" fill="url(#g-daikon)" stroke="#d2cbb3" />
    <path d="M40 66 q4 1 7 0 M53 76 q4 1 6 0 M41 82 q3 1 5 0" stroke="#cfc8b4" strokeWidth="1" fill="none" />
    <Face x={50} y={52} s={0.95} mood={mood} />
  </>
);

const carrot: Draw = (mood) => (
  <>
    <Shadow rx={14} cy={96} />
    {[-26, -10, 8, 24].map((angle, index) => (
      <g key={angle} transform={`translate(50 34) rotate(${angle})`}>
        <path d={`M0 0 L0 ${-26 - index * 2}`} stroke="#5aa144" strokeWidth="2" strokeLinecap="round" />
        {[8, 14, 20].map((offset) => (
          <g key={offset}>
            <ellipse cx="-4" cy={-offset} rx="4" ry="2" fill="#6fb552" transform={`rotate(-30 -4 ${-offset})`} />
            <ellipse cx="4" cy={-offset - 2} rx="4" ry="2" fill="#6fb552" transform={`rotate(30 4 ${-offset - 2})`} />
          </g>
        ))}
      </g>
    ))}
    <path d="M33 37 C33 30 67 30 67 37 C65 57 57 81 50 97 C43 81 35 57 33 37 Z" fill="url(#g-carrot)" />
    <path d="M38 62 q4 1 8 0 M55 70 q4 1 7 -1 M42 80 q3 1 5 0 M56 50 q3 1 6 0" stroke="#c9551b" strokeWidth="1.2" fill="none" opacity="0.6" strokeLinecap="round" />
    <Shine cx={40} cy={44} rx={3} ry={7} rotate={-10} />
    <Face x={50} y={50} s={0.95} mood={mood} />
  </>
);

const spinach: Draw = (mood) => (
  <>
    <Shadow rx={22} />
    <Leaf x={50} y={86} angle={-55} length={40} width={15} fill="url(#g-leaf-dark)" />
    <Leaf x={50} y={86} angle={55} length={40} width={15} fill="url(#g-leaf-dark)" />
    <Leaf x={50} y={86} angle={-22} length={52} width={19} fill="url(#g-leaf-dark)" />
    <Leaf x={50} y={86} angle={22} length={52} width={19} fill="url(#g-leaf-dark)" />
    <Leaf x={50} y={88} angle={0} length={60} width={22} fill="url(#g-leaf)" />
    <path d="M44 86 Q50 98 56 86 Z" fill="#e0718c" />
    <Face x={50} y={58} s={0.95} mood={mood} />
  </>
);

const cucumber: Draw = (mood) => (
  <>
    <Shadow rx={28} />
    <path d="M18 76 C12 76 10 70 14 66" stroke="#4d8a38" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M17 72 C18 52 48 30 78 24 C88 22 91 31 84 37 C66 52 46 70 31 81 C24 86 16 82 17 72 Z" fill="url(#g-cucumber)" stroke="#2c6b2c" strokeOpacity="0.4" />
    {[
      [30, 66],
      [40, 58],
      [52, 48],
      [64, 40],
      [74, 32],
      [36, 74],
      [48, 64],
      [60, 55],
    ].map(([cx, cy]) => (
      <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.2" fill="#d6f0b0" opacity="0.8" />
    ))}
    <Shine cx={50} cy={44} rx={12} ry={2.6} rotate={-38} />
    <g transform="translate(86 28)">
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cx="0" cy="-5" rx="3.2" ry="5" fill="#ffd84a" transform={`rotate(${angle})`} />
      ))}
      <circle r="2.4" fill="#f2a92a" />
    </g>
    <Face x={45} y={58} s={0.95} mood={mood} />
  </>
);

const eggplant: Draw = (mood) => (
  <>
    <Shadow />
    <path d="M50 32 C67 32 80 52 78 72 C76 88 62 97 48 95 C31 93 22 78 27 61 C31 46 37 32 50 32 Z" fill="url(#g-eggplant)" />
    <Shine cx={38} cy={52} rx={4} ry={10} rotate={20} />
    <path d="M36 38 C38 30 62 30 64 38 L60 46 L55 39 L50 47 L45 39 L40 46 Z" fill="#4c6b3a" stroke="#2f4a24" strokeOpacity="0.5" strokeLinejoin="round" />
    <path d="M50 32 Q50 22 56 17" stroke="#4c6b3a" strokeWidth="4" fill="none" strokeLinecap="round" />
    <Face x={52} y={67} s={1.1} mood={mood} light />
  </>
);

const pepper: Draw = (mood) => (
  <>
    <Shadow rx={22} />
    <path
      d="M29 42 C29 32 42 30 50 35 C58 30 71 32 71 42 C75 58 73 79 63 89 C59 93 55 89 50 93 C45 89 41 93 37 89 C27 79 25 58 29 42 Z"
      fill="url(#g-pepper)"
      stroke="#2c6b2c"
      strokeOpacity="0.35"
    />
    <path d="M50 37 C48 56 49 76 50 92 M38 40 C35 58 36 76 38 88 M62 40 C65 58 64 76 62 88" stroke="#1f5a22" strokeOpacity="0.22" strokeWidth="1.5" fill="none" />
    <Shine cx={38} cy={52} rx={3.5} ry={9} rotate={8} />
    <path d="M39 37 Q50 27 61 37 Q50 42 39 37 Z" fill="#437b33" />
    <path d="M50 32 C50 24 54 20 59 18" stroke="#437b33" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    <Face x={50} y={63} s={1.05} mood={mood} />
  </>
);

const watermelon: Draw = (mood) => (
  <>
    <Shadow rx={30} cy={94} />
    <circle cx="50" cy="60" r="32" fill="url(#g-melon)" />
    <g clipPath="url(#clip-melon)" stroke="#2c6a2b" strokeWidth="4" fill="none" strokeLinejoin="round">
      {[22, 36, 50, 64, 78].map((x) => (
        <path key={x} d={`M${x} 26 l3 7 -3 7 3 7 -3 7 3 7 -3 7 3 7 -3 7 3 7`} />
      ))}
    </g>
    <Shine cx={36} cy={44} rx={9} ry={5} />
    <path d="M50 28 C50 22 54 20 58 21 C63 22 62 28 58 28 C55 28 55 24 58 24" stroke="#4d8a38" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <ellipse cx="50" cy="66" rx="15" ry="10" fill="#b8e59a" opacity="0.55" />
    <Face x={50} y={64} s={1.15} mood={mood} />
  </>
);

const onion: Draw = (mood) => (
  <>
    <Shadow rx={22} />
    <path d="M50 30 C47 20 43 12 38 6 M50 30 C52 20 56 12 62 6" stroke="#6aa84f" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    <path d="M50 92 L45 98 M50 92 L50 99 M50 92 L55 98" stroke="#d8c7a0" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <path d="M50 26 C56 36 78 46 78 66 C78 82 64 92 50 92 C36 92 22 82 22 66 C22 46 44 36 50 26 Z" fill="url(#g-onion)" stroke="#a8692a" strokeOpacity="0.4" />
    <path d="M50 30 C43 44 35 54 35 70 M50 30 C57 44 65 54 65 70" stroke="#b97832" strokeOpacity="0.35" strokeWidth="1.4" fill="none" />
    <Shine cx={35} cy={56} rx={4} ry={9} rotate={20} />
    <Face x={50} y={70} s={1.05} mood={mood} />
  </>
);

const broadBean: Draw = (mood) => (
  <>
    <Shadow rx={26} />
    <g transform="rotate(-28 50 60)">
      <path
        d="M14 60 C14 46 26 42 38 44 C46 38 58 38 66 44 C78 42 88 48 88 60 C88 72 78 76 66 74 C58 80 46 80 38 74 C26 76 14 72 14 60 Z"
        fill="url(#g-beanpod)"
        stroke="#4f8a3a"
        strokeOpacity="0.45"
      />
      <path d="M20 57 Q50 49 84 57" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="2" fill="none" />
      <path d="M88 60 C93 60 96 56 95 51" stroke="#4f8a3a" strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
    <Face x={50} y={61} s={1} mood={mood} />
  </>
);

const pea: Draw = (mood) => (
  <>
    <Shadow rx={26} />
    <path d="M14 72 C22 50 54 36 86 32 C88 44 76 60 54 70 C40 77 24 80 14 72 Z" fill="url(#g-pea)" stroke="#3f7f34" strokeOpacity="0.45" />
    {[
      [28, 66],
      [42, 59],
      [57, 51],
      [71, 43],
    ].map(([cx, cy]) => (
      <ellipse key={cx} cx={cx} cy={cy} rx="6" ry="4.5" fill="#e2f6b8" opacity="0.5" />
    ))}
    <path d="M86 32 C92 28 94 22 90 18 C87 15 83 18 85 21" stroke="#5c9c46" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    <path d="M14 72 C10 74 9 78 11 82" stroke="#5c9c46" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <Face x={48} y={62} s={0.9} mood={mood} />
  </>
);

const strawberry: Draw = (mood) => (
  <>
    <Shadow rx={22} />
    <path d="M50 94 C34 86 20 68 22 50 C24 38 36 32 50 36 C64 32 76 38 78 50 C80 68 66 86 50 94 Z" fill="url(#g-strawberry)" stroke="#b3283a" strokeOpacity="0.3" />
    {[
      [34, 47],
      [46, 44],
      [58, 45],
      [68, 50],
      [28, 59],
      [72, 59],
      [32, 71],
      [68, 71],
      [40, 81],
      [60, 81],
      [50, 87],
    ].map(([cx, cy]) => (
      <ellipse key={`${cx}-${cy}`} cx={cx} cy={cy} rx="1.3" ry="2" fill="#ffe28a" />
    ))}
    <Leaf x={50} y={38} angle={-120} length={15} width={6} />
    <Leaf x={50} y={38} angle={-72} length={15} width={6} />
    <Leaf x={50} y={38} angle={72} length={15} width={6} />
    <Leaf x={50} y={38} angle={120} length={15} width={6} />
    <path d="M50 37 Q50 27 55 21" stroke="#4d8a38" strokeWidth="3" fill="none" strokeLinecap="round" />
    <Shine cx={35} cy={54} rx={4} ry={8} rotate={20} />
    <Face x={50} y={64} s={1.05} mood={mood} />
  </>
);

const drawings: Record<CropKey, Draw> = {
  トマト: tomato,
  トウモロコシ: corn,
  エダマメ: edamame,
  バジル: basil,
  コマツナ: komatsuna,
  リーフレタス: lettuce,
  カブ: turnip,
  ダイコン: daikon,
  ニンジン: carrot,
  ホウレンソウ: spinach,
  キュウリ: cucumber,
  ナス: eggplant,
  ピーマン: pepper,
  スイカ: watermelon,
  タマネギ: onion,
  ソラマメ: broadBean,
  エンドウ: pea,
  イチゴ: strawberry,
};

export function isCropKey(value: string | undefined): value is CropKey {
  return Boolean(value && value in drawings);
}

/** Raw drawing for embedding inside another <svg> that uses the 100×100 space. */
export function CropShape({ crop, mood = "happy" }: { crop: string; mood?: Mood }) {
  return <>{isCropKey(crop) ? drawings[crop](mood) : <Sprout />}</>;
}

export function CropIcon({ crop, mood = "happy", className }: { crop: string; mood?: Mood; className?: string }) {
  const draw = isCropKey(crop) ? drawings[crop] : undefined;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {draw ? draw(mood) : <Sprout />}
    </svg>
  );
}

/** Crops grown on a tall stalk get a stake while young. */
const stalkCrops = new Set<string>(["トマト", "トウモロコシ", "キュウリ", "ナス", "ピーマン", "スイカ", "エダマメ", "エンドウ", "ソラマメ"]);

export type GrowthStage = "sprout" | "young" | "ready";

export function Sprout({ face = false }: { face?: boolean }) {
  return (
    <>
      <ellipse cx="50" cy="86" rx="26" ry="8" fill="#7a5134" opacity="0.55" />
      <path d="M50 86 Q49 70 50 58" stroke="#6aa84f" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M50 60 C40 60 30 54 28 44 C38 42 48 48 50 60 Z" fill="url(#g-leaf)" />
      <path d="M50 60 C60 60 70 54 72 44 C62 42 52 48 50 60 Z" fill="url(#g-leaf)" />
      {face ? <Face x={50} y={74} s={0.7} /> : null}
    </>
  );
}

function YoungPlant({ crop }: { crop: string }) {
  if (stalkCrops.has(crop)) {
    return (
      <>
        <ellipse cx="50" cy="88" rx="24" ry="7" fill="#7a5134" opacity="0.5" />
        {crop !== "トウモロコシ" && crop !== "エダマメ" ? <rect x="62" y="22" width="3.5" height="66" rx="1.5" fill="#c49a64" /> : null}
        <path d="M50 88 Q48 60 52 26" stroke="#5c9c46" strokeWidth="4" fill="none" strokeLinecap="round" />
        <Leaf x={51} y={72} angle={-55} length={24} width={10} />
        <Leaf x={51} y={64} angle={55} length={24} width={10} />
        <Leaf x={51} y={50} angle={-50} length={22} width={9} />
        <Leaf x={52} y={42} angle={48} length={20} width={9} />
        <Leaf x={52} y={30} angle={0} length={14} width={7} />
      </>
    );
  }
  return (
    <>
      <ellipse cx="50" cy="88" rx="26" ry="7" fill="#7a5134" opacity="0.5" />
      <Leaf x={50} y={86} angle={-60} length={28} width={12} />
      <Leaf x={50} y={86} angle={60} length={28} width={12} />
      <Leaf x={50} y={86} angle={-25} length={36} width={14} fill="url(#g-leaf-dark)" />
      <Leaf x={50} y={86} angle={25} length={36} width={14} fill="url(#g-leaf-dark)" />
      <Leaf x={50} y={88} angle={0} length={42} width={15} />
    </>
  );
}

export function PlotPlant({ crop, stage, mood = "happy" }: { crop: string; stage: GrowthStage; mood?: Mood }) {
  return (
    <svg viewBox="0 0 100 100" className="plot-plant" aria-hidden="true">
      {stage === "sprout" ? <Sprout /> : stage === "young" ? <YoungPlant crop={crop} /> : isCropKey(crop) ? drawings[crop](mood) : <Sprout />}
    </svg>
  );
}
