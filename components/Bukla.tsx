// Bukla — Bookly's chameleon (buqalamun). Flat, chunky, friendly; one SVG, six poses.
// Like a real chameleon he takes on the colour of the book you are reading: pass `aura`
// (the book's cover colour) and his skin blends towards it. Colours live in CSS (.bukla …).
import type { CSSProperties } from "react";

export type BuklaPose = "reading" | "waving" | "cheering" | "sleeping" | "trophy" | "confused";

const ARM = { strokeWidth: 13, strokeLinecap: "round" as const, fill: "none" };

export function Bukla({ pose = "reading", size = 120, aura, className = "", title }: { pose?: BuklaPose; size?: number; aura?: string; className?: string; title?: string }) {
  const style = aura ? ({ ["--bk-tint" as string]: aura } as CSSProperties) : undefined;
  const asleep = pose === "sleeping";
  const look = pose === "reading" ? { x: 0, y: 4 } : pose === "confused" ? { x: -4, y: -3 } : { x: 1, y: 0 };
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={`bukla bukla-${pose}${aura ? " has-aura" : ""} ${className}`}
      style={style}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* soft ground shadow */}
      <ellipse cx="104" cy="190" rx="58" ry="6" className="bk-shadow" />

      {/* tail: a curl with the gold bookmark ribbon tied on it */}
      <path d="M72 162 C 40 170 22 146 34 126 C 45 108 72 112 70 132 C 68 146 50 146 50 133" className="bk-stroke-main" strokeWidth="15" strokeLinecap="round" fill="none" />
      <path d="M58 166 l -6 14 l 7 -4 l 4 7 l 2 -15 z" className="bk-gold" />

      {/* body + belly + feet */}
      <ellipse cx="104" cy="148" rx="45" ry="39" className="bk-main" />
      <ellipse cx="108" cy="155" rx="29" ry="26" className="bk-belly" />
      <ellipse cx="84" cy="183" rx="15" ry="8" className="bk-dark" />
      <ellipse cx="126" cy="183" rx="15" ry="8" className="bk-dark" />

      {/* resting arms (hidden by poses that raise them) */}
      {pose === "sleeping" && <path d="M80 140 Q 92 158 106 152" className="bk-stroke-dark" {...ARM} strokeWidth={11} />}
      {pose === "confused" && <path d="M76 146 Q 84 160 98 158" className="bk-stroke-main" {...ARM} strokeWidth={12} />}
      {pose === "sleeping" && <path d="M134 140 Q 124 158 110 152" className="bk-stroke-dark" {...ARM} strokeWidth={11} />}

      <g className={asleep ? "bk-head bk-tilt" : "bk-head"}>
        {/* casque (the chameleon crest) */}
        <path d="M66 56 C 64 22 110 6 132 28 C 116 32 106 44 104 58 Z" className="bk-dark" />
        <path d="M78 46 C 84 30 104 22 118 26" className="bk-stroke-light" strokeWidth="5" strokeLinecap="round" fill="none" />
        {/* head */}
        <ellipse cx="100" cy="86" rx="57" ry="48" className="bk-main" />
        <ellipse cx="100" cy="108" rx="40" ry="20" className="bk-light" opacity="0.55" />
        <circle cx="62" cy="64" r="6" className="bk-light" />
        <circle cx="140" cy="62" r="5" className="bk-light" />
        <circle cx="54" cy="96" r="4" className="bk-light" />
        <circle cx="148" cy="98" r="3.5" className="bk-light" />

        {/* eyes: chameleon turrets */}
        <circle cx="74" cy="80" r="22" className="bk-dark" />
        <circle cx="126" cy="80" r="22" className="bk-dark" />
        {asleep ? (
          <g className="bk-ink-stroke" strokeWidth="4" strokeLinecap="round" fill="none">
            <path d="M62 82 Q 74 92 86 82" />
            <path d="M114 82 Q 126 92 138 82" />
          </g>
        ) : (
          <g className="bk-eyes">
            <circle cx="74" cy="80" r="16" className="bk-white" />
            <circle cx="126" cy="80" r="16" className="bk-white" />
            <circle cx={74 + look.x} cy={80 + look.y} r="9.5" className="bk-ink" />
            <circle cx={126 + look.x} cy={80 + look.y} r="9.5" className="bk-ink" />
            <circle cx={78 + look.x} cy={76 + look.y} r="3.6" className="bk-white" />
            <circle cx={130 + look.x} cy={76 + look.y} r="3.6" className="bk-white" />
          </g>
        )}
        {pose === "confused" && <path d="M110 54 Q 126 46 142 54" className="bk-ink-stroke" strokeWidth="4" strokeLinecap="round" fill="none" />}

        {/* nostrils + mouth */}
        <circle cx="94" cy="101" r="1.8" className="bk-ink" />
        <circle cx="106" cy="101" r="1.8" className="bk-ink" />
        {pose === "cheering" || pose === "waving" || pose === "trophy" ? (
          <>
            <path d="M84 110 Q 100 132 116 110 Z" className="bk-ink" />
            <path d="M92 119 Q 100 127 108 119 Q 100 115 92 119 Z" className="bk-tongue" />
          </>
        ) : pose === "confused" ? (
          <path d="M88 116 Q 94 111 100 116 T 112 116" className="bk-ink-stroke" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        ) : asleep ? (
          <ellipse cx="100" cy="115" rx="4" ry="3" className="bk-ink" />
        ) : (
          <path d="M86 110 Q 100 122 114 110" className="bk-ink-stroke" strokeWidth="3.8" strokeLinecap="round" fill="none" />
        )}
      </g>

      {/* ─── pose props ─── */}
      {pose === "reading" && (
        <g>
          <path d="M70 150 Q 72 132 84 138" className="bk-stroke-main" {...ARM} />
          <path d="M138 150 Q 136 132 124 138" className="bk-stroke-main" {...ARM} />
          {/* open book */}
          <path d="M104 142 L 70 132 L 70 172 L 104 180 Z" className="bk-cover" />
          <path d="M104 142 L 138 132 L 138 172 L 104 180 Z" className="bk-cover" />
          <path d="M104 146 L 75 138 L 75 168 L 104 175 Z" className="bk-page" />
          <path d="M104 146 L 133 138 L 133 168 L 104 175 Z" className="bk-page-2" />
          <path d="M116 142 l 0 16 l 5 -4 l 5 4 l 0 -19 z" className="bk-gold" />
          <circle cx="72" cy="152" r="8" className="bk-main" />
          <circle cx="136" cy="152" r="8" className="bk-main" />
        </g>
      )}

      {pose === "waving" && (
        <g>
          <path d="M76 146 Q 84 160 98 158" className="bk-stroke-main" {...ARM} strokeWidth={12} />
          <path d="M140 136 Q 158 120 162 96" className="bk-stroke-main" {...ARM} />
          <g className="bk-wave">
            <circle cx="163" cy="88" r="10" className="bk-main" />
            <path d="M176 76 q 6 6 4 14 M182 70 q 9 9 6 21" className="bk-stroke-dark" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.5" />
          </g>
        </g>
      )}

      {pose === "cheering" && (
        <g>
          <path d="M68 136 Q 48 118 44 92" className="bk-stroke-main" {...ARM} />
          <path d="M140 136 Q 160 118 164 92" className="bk-stroke-main" {...ARM} />
          <circle cx="43" cy="85" r="10" className="bk-main" />
          <circle cx="165" cy="85" r="10" className="bk-main" />
          <g className="bk-sparkles">
            <path d="M30 50 l 4 10 l 10 4 l -10 4 l -4 10 l -4 -10 l -10 -4 l 10 -4 z" className="bk-gold" />
            <path d="M172 40 l 3 7 l 7 3 l -7 3 l -3 7 l -3 -7 l -7 -3 l 7 -3 z" className="bk-gold" />
            <circle cx="182" cy="110" r="4" className="bk-gold" />
            <circle cx="20" cy="112" r="3" className="bk-gold" />
          </g>
        </g>
      )}

      {pose === "sleeping" && (
        <g className="bk-zzz bk-ink-soft">
          <text x="150" y="44" fontSize="22" fontWeight="800">
            Z
          </text>
          <text x="170" y="26" fontSize="15" fontWeight="800">
            z
          </text>
        </g>
      )}

      {pose === "trophy" && (
        <g>
          <path d="M74 150 Q 76 134 90 138" className="bk-stroke-main" {...ARM} />
          <path d="M134 150 Q 132 134 118 138" className="bk-stroke-main" {...ARM} />
          {/* cup */}
          <path d="M82 120 h 44 v 10 c 0 16 -10 26 -22 26 c -12 0 -22 -10 -22 -26 z" className="bk-gold" />
          <path d="M82 126 c -12 0 -14 16 -2 18 M126 126 c 12 0 14 16 2 18" className="bk-stroke-gold" strokeWidth="5" fill="none" strokeLinecap="round" />
          <rect x="98" y="155" width="12" height="10" className="bk-gold-dark" />
          <rect x="88" y="164" width="32" height="9" rx="3" className="bk-gold-dark" />
          <path d="M104 128 l 3 6 l 6 1 l -4.5 4 l 1 6 l -5.5 -3 l -5.5 3 l 1 -6 l -4.5 -4 l 6 -1 z" className="bk-white" opacity="0.9" />
          <circle cx="78" cy="152" r="8" className="bk-main" />
          <circle cx="130" cy="152" r="8" className="bk-main" />
          <g className="bk-sparkles">
            <path d="M160 108 l 3 7 l 7 3 l -7 3 l -3 7 l -3 -7 l -7 -3 l 7 -3 z" className="bk-gold" />
            <path d="M40 104 l 2.5 6 l 6 2.5 l -6 2.5 l -2.5 6 l -2.5 -6 l -6 -2.5 l 6 -2.5 z" className="bk-gold" />
          </g>
        </g>
      )}

      {pose === "confused" && (
        <g>
          <path d="M140 140 Q 166 124 156 96" className="bk-stroke-main" {...ARM} />
          <circle cx="152" cy="90" r="9" className="bk-main" />
          <text x="164" y="58" fontSize="34" fontWeight="900" className="bk-gold bk-q">
            ?
          </text>
        </g>
      )}
    </svg>
  );
}
