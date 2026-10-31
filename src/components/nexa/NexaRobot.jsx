// NexaRobot.jsx — modern cute floating robot matching the Nexa dark + mint theme.
// Blinks, waves, floats. Pure SVG, no card, responsive.
export default function NexaRobot({ className = "" }) {
  return (
    <div className={`nexa-robot-wrap ${className}`} aria-hidden="true">
      <style>{`
        .nexa-robot-wrap { width: clamp(130px, 26vw, 230px); aspect-ratio: 200 / 225; }
        .nexa-robot-wrap svg { width: 100%; height: 100%; overflow: visible; display: block; }
        .nx-float  { animation: nx-float 3.4s ease-in-out infinite; }
        .nx-aura   { transform-box: fill-box; transform-origin: center; animation: nx-aura 4s ease-in-out infinite; }
        .nx-shadow { transform-box: fill-box; transform-origin: center; animation: nx-shadow 3.4s ease-in-out infinite; }
        .nx-eye    { transform-box: fill-box; transform-origin: center; animation: nx-blink 4.6s infinite; }
        .nx-wave   { transform-box: view-box; transform-origin: 132px 150px; animation: nx-wave 1.2s ease-in-out infinite; }
        .nx-pulse  { animation: nx-pulse 1.8s ease-in-out infinite; }
        .nx-twinkle   { animation: nx-twinkle 2.2s ease-in-out infinite; }
        .nx-twinkle-2 { animation: nx-twinkle 2.2s ease-in-out .9s infinite; }
        .nx-cheek  { animation: nx-cheek 3.4s ease-in-out infinite; }
        @keyframes nx-float   { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        @keyframes nx-aura    { 0%,100% { transform: scale(1); opacity: .22; } 50% { transform: scale(1.08); opacity: .34; } }
        @keyframes nx-shadow  { 0%,100% { transform: scale(1); opacity: .5; } 50% { transform: scale(.78); opacity: .25; } }
        @keyframes nx-blink   { 0%,91%,100% { transform: scaleY(1); } 94.5% { transform: scaleY(.08); } }
        @keyframes nx-wave    { 0%,100% { transform: rotate(-6deg); } 50% { transform: rotate(24deg); } }
        @keyframes nx-pulse   { 0%,100% { opacity: 1; } 50% { opacity: .35; } }
        @keyframes nx-twinkle { 0%,100% { opacity: .15; transform: scale(.6); } 50% { opacity: 1; transform: scale(1); } }
        @keyframes nx-cheek   { 0%,100% { opacity: .35; } 50% { opacity: .6; } }
        .nx-twinkle, .nx-twinkle-2 { transform-box: fill-box; transform-origin: center; }
        @media (prefers-reduced-motion: reduce) {
          .nx-float, .nx-aura, .nx-shadow, .nx-eye, .nx-wave, .nx-pulse,
          .nx-twinkle, .nx-twinkle-2, .nx-cheek { animation: none; }
        }
      `}</style>
      <svg viewBox="0 0 200 225" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="nxShell" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f8fafc" />
            <stop offset="1" stopColor="#b6c2d1" />
          </linearGradient>
          <linearGradient id="nxVisor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0f1a2b" />
            <stop offset="1" stopColor="#070d18" />
          </linearGradient>
          <radialGradient id="nxAura">
            <stop offset="0" stopColor="#2dd4bf" />
            <stop offset="1" stopColor="#2dd4bf" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="nxGlow">
            <stop offset="0" stopColor="#5eead4" />
            <stop offset="1" stopColor="#5eead4" stopOpacity="0" />
          </radialGradient>
          <filter id="nxEyeGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.5" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {/* soft mint aura that blends into the dark background */}
        <circle className="nx-aura" cx="100" cy="112" r="96" fill="url(#nxAura)" />
        {/* sparkles */}
        <path className="nx-twinkle" d="M172 44 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" fill="#5eead4" />
        <path className="nx-twinkle-2" d="M26 60 l2 4.5 4.5 2 -4.5 2 -2 4.5 -2 -4.5 -4.5 -2 4.5 -2z" fill="#99f6e4" />
        {/* ground glow */}
        <ellipse className="nx-shadow" cx="100" cy="216" rx="36" ry="5.5" fill="#2dd4bf" opacity=".5" />
        <g className="nx-float">
          {/* antenna */}
          <line x1="100" y1="44" x2="100" y2="28" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
          <circle className="nx-pulse" cx="100" cy="23" r="12" fill="url(#nxGlow)" />
          <circle cx="100" cy="23" r="5.5" fill="#5eead4" />
          {/* ear discs */}
          <circle cx="31" cy="88" r="10" fill="#2dd4bf" />
          <circle cx="31" cy="88" r="5" fill="#0f766e" />
          <circle cx="169" cy="88" r="10" fill="#2dd4bf" />
          <circle cx="169" cy="88" r="5" fill="#0f766e" />
          {/* left arm (resting) */}
          <rect x="58" y="148" width="15" height="32" rx="7.5" fill="#cbd5e1" transform="rotate(10 66 152)" />
          <circle cx="62" cy="182" r="9" fill="#f1f5f9" />
          {/* thruster glow */}
          <ellipse className="nx-pulse" cx="100" cy="200" rx="18" ry="6" fill="#2dd4bf" opacity=".55" />
          {/* body */}
          <rect x="68" y="134" width="64" height="62" rx="30" fill="url(#nxShell)" />
          <rect x="84" y="150" width="32" height="20" rx="10" fill="#0b1220" />
          <circle className="nx-pulse" cx="100" cy="160" r="4.5" fill="#5eead4" />
          {/* head */}
          <rect x="36" y="44" width="128" height="90" rx="45" fill="url(#nxShell)" />
          <rect x="48" y="56" width="104" height="66" rx="33" fill="url(#nxVisor)" stroke="#134e4a" strokeWidth="1.5" />
          {/* visor shine */}
          <path d="M62 66 Q80 58 98 62" stroke="#fff" strokeOpacity=".18" strokeWidth="3" fill="none" strokeLinecap="round" />
          {/* eyes (blink) */}
          <g className="nx-eye" filter="url(#nxEyeGlow)">
            <rect x="68" y="76" width="16" height="24" rx="8" fill="#5eead4" />
            <circle cx="74" cy="83" r="3" fill="#fff" />
          </g>
          <g className="nx-eye" filter="url(#nxEyeGlow)">
            <rect x="116" y="76" width="16" height="24" rx="8" fill="#5eead4" />
            <circle cx="122" cy="83" r="3" fill="#fff" />
          </g>
          {/* tiny smile + cheeks */}
          <path d="M93 106 Q100 112 107 106" stroke="#5eead4" strokeWidth="3" fill="none" strokeLinecap="round" />
          <ellipse className="nx-cheek" cx="62" cy="106" rx="6" ry="3.5" fill="#fda4af" />
          <ellipse className="nx-cheek" cx="138" cy="106" rx="6" ry="3.5" fill="#fda4af" />
          {/* waving arm (pivots at shoulder) */}
          <g className="nx-wave">
            <rect x="124" y="108" width="16" height="42" rx="8" fill="#cbd5e1" />
            <circle cx="132" cy="105" r="11.5" fill="#f1f5f9" />
            <circle cx="132" cy="105" r="5" fill="#2dd4bf" opacity=".9" />
          </g>
        </g>
      </svg>
    </div>
  );
}