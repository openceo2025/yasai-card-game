/**
 * Shared gradients and patterns for every illustration. Rendered once at the app root so that
 * hand cards, plots and overlays can reference the same ids without duplicating definitions.
 */
export function ArtDefs() {
  return (
    <svg className="art-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="g-tomato" cx="36%" cy="32%" r="75%">
          <stop offset="0" stopColor="#ffa189" />
          <stop offset="0.5" stopColor="#ef5d45" />
          <stop offset="1" stopColor="#c43a2d" />
        </radialGradient>
        <linearGradient id="g-leaf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd06a" />
          <stop offset="1" stopColor="#4c9a3d" />
        </linearGradient>
        <linearGradient id="g-leaf-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fa84a" />
          <stop offset="1" stopColor="#2f6f2e" />
        </linearGradient>
        <linearGradient id="g-leaf-light" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d4f09c" />
          <stop offset="1" stopColor="#95cf62" />
        </linearGradient>
        <linearGradient id="g-basil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8fdc66" />
          <stop offset="1" stopColor="#389135" />
        </linearGradient>
        <linearGradient id="g-corn" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffe68a" />
          <stop offset="0.6" stopColor="#ffcf45" />
          <stop offset="1" stopColor="#eeaa2c" />
        </linearGradient>
        <linearGradient id="g-husk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c6e59a" />
          <stop offset="1" stopColor="#6cab4d" />
        </linearGradient>
        <linearGradient id="g-edamame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c3e585" />
          <stop offset="1" stopColor="#6ea945" />
        </linearGradient>
        <radialGradient id="g-root" cx="38%" cy="30%" r="80%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.7" stopColor="#f6f3e8" />
          <stop offset="1" stopColor="#ddd8c6" />
        </radialGradient>
        <linearGradient id="g-daikon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dcefb8" />
          <stop offset="0.3" stopColor="#fbfbf3" />
          <stop offset="1" stopColor="#ebe7d6" />
        </linearGradient>
        <linearGradient id="g-carrot" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffb25c" />
          <stop offset="0.6" stopColor="#f47b2a" />
          <stop offset="1" stopColor="#d9601c" />
        </linearGradient>
        <linearGradient id="g-cucumber" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8bc65a" />
          <stop offset="1" stopColor="#2f7431" />
        </linearGradient>
        <radialGradient id="g-eggplant" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#a47bd0" />
          <stop offset="0.55" stopColor="#6c3d99" />
          <stop offset="1" stopColor="#40205f" />
        </radialGradient>
        <radialGradient id="g-pepper" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#9be070" />
          <stop offset="0.6" stopColor="#4ea43a" />
          <stop offset="1" stopColor="#2c7327" />
        </radialGradient>
        <radialGradient id="g-melon" cx="38%" cy="32%" r="78%">
          <stop offset="0" stopColor="#a6dc7c" />
          <stop offset="1" stopColor="#4f9a3f" />
        </radialGradient>
        <radialGradient id="g-onion" cx="38%" cy="35%" r="78%">
          <stop offset="0" stopColor="#fbe0ad" />
          <stop offset="0.6" stopColor="#e3a65a" />
          <stop offset="1" stopColor="#b9772f" />
        </radialGradient>
        <linearGradient id="g-beanpod" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe68a" />
          <stop offset="1" stopColor="#5fa443" />
        </linearGradient>
        <linearGradient id="g-pea" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b4e27e" />
          <stop offset="1" stopColor="#4f9a3d" />
        </linearGradient>
        <radialGradient id="g-strawberry" cx="38%" cy="32%" r="78%">
          <stop offset="0" stopColor="#ff9a9a" />
          <stop offset="0.55" stopColor="#ec3f4f" />
          <stop offset="1" stopColor="#c22a3c" />
        </radialGradient>
        <linearGradient id="g-soil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8c6040" />
          <stop offset="1" stopColor="#5d3c26" />
        </linearGradient>
        <linearGradient id="g-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2b77e" />
          <stop offset="1" stopColor="#b98651" />
        </linearGradient>
        <linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fd4ee" />
          <stop offset="0.6" stopColor="#d7eff8" />
          <stop offset="1" stopColor="#fbf6e4" />
        </linearGradient>
        <radialGradient id="g-sun" cx="40%" cy="38%" r="70%">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="0.6" stopColor="#ffd661" />
          <stop offset="1" stopColor="#f6b73c" />
        </radialGradient>
        <linearGradient id="g-cloud-gray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9d3de" />
          <stop offset="1" stopColor="#8e9cae" />
        </linearGradient>
        <radialGradient id="g-ladybug" cx="38%" cy="30%" r="80%">
          <stop offset="0" stopColor="#ff8a78" />
          <stop offset="0.6" stopColor="#e2402f" />
          <stop offset="1" stopColor="#b52a22" />
        </radialGradient>
        <radialGradient id="g-aphid" cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#e6f7a6" />
          <stop offset="1" stopColor="#9ccb4f" />
        </radialGradient>
        <linearGradient id="g-sack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e7cf9f" />
          <stop offset="1" stopColor="#c19b62" />
        </linearGradient>
        <linearGradient id="g-straw" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbe39a" />
          <stop offset="1" stopColor="#dbb45a" />
        </linearGradient>
        <linearGradient id="g-film" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#e7f3f7" stopOpacity="0.55" />
        </linearGradient>
        <pattern id="p-kernel" width="7" height="6" patternUnits="userSpaceOnUse">
          <rect x="0.6" y="0.5" width="5.8" height="5" rx="2.3" fill="#ffd756" stroke="#e5a52a" strokeWidth="0.6" />
        </pattern>
        <pattern id="p-net" width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 0 L6 6 M6 0 L0 6" stroke="#5f9a4f" strokeWidth="0.7" opacity="0.8" />
        </pattern>
        <clipPath id="clip-melon">
          <circle cx="50" cy="60" r="32" />
        </clipPath>
      </defs>
    </svg>
  );
}
