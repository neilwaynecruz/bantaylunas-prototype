import { useId } from "react";

// The sculpture uses the official monogram's exact compound path.
const MONOGRAM_PATH = [
  "M 30 18 H 92 C 129 18 149 37 149 65 C 149 84 140 96 124 103 C 147 108 160 122 160 144 C 160 174 137 192 101 192 H 52 C 38 192 30 184 30 170 Z",
  "M 63 46 V 88 H 93 C 109 88 117 80 117 67 C 117 54 109 46 93 46 Z",
  "M 73 116 V 163 H 98 C 117 163 127 154 127 140 C 127 126 117 116 98 116 Z",
  "M 46 60 C 43 60 41 62 41 65 V 139 C 37 142 35 146 35 150 C 35 156 40 161 46 161 C 52 161 57 156 57 150 C 57 146 55 142 51 139 V 65 C 51 62 49 60 46 60 Z",
].join(" ");

export function LoginArtwork() {
  const artworkId = useId();
  return (
    <svg
      className="bl-login__art"
      viewBox="0 0 600 390"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={`${artworkId}-face`}
          x1="30"
          y1="18"
          x2="160"
          y2="192"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#D8EDE8" />
          <stop offset=".42" stopColor="#BEE1CB" />
          <stop offset="1" stopColor="#65A593" />
        </linearGradient>
        <linearGradient
          id={`${artworkId}-edge`}
          x1="30"
          y1="18"
          x2="160"
          y2="192"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#86BCA7" stopOpacity=".8" />
          <stop offset="1" stopColor="#277865" stopOpacity=".4" />
        </linearGradient>
        <radialGradient id={`${artworkId}-aura`}>
          <stop stopColor="#BEE1CB" stopOpacity=".14" />
          <stop offset="1" stopColor="#BEE1CB" stopOpacity="0" />
        </radialGradient>
        <path id={`${artworkId}-mark`} d={MONOGRAM_PATH} fillRule="evenodd" />
      </defs>
      <ellipse cx="316" cy="206" rx="270" ry="180" fill={`url(#${artworkId}-aura)`} />
      <g stroke="#BEE1CB" strokeWidth=".65" opacity=".14" transform="rotate(-24 300 192)">
        {[0, 1, 2, 3, 4, 5, 6].map((contourIndex) => (
          <ellipse
            key={contourIndex}
            cx="300"
            cy="192"
            rx={170 + contourIndex * 24}
            ry={119 + contourIndex * 19}
          />
        ))}
      </g>
      <g className="bl-login__sculpture" transform="translate(149 13) scale(1.65)">
        {[8, 7, 6, 5, 4, 3, 2, 1].map((layer) => (
          <use
            key={layer}
            href={`#${artworkId}-mark`}
            transform={`translate(${layer * 3.3} ${layer * 1.8})`}
            fill={`url(#${artworkId}-edge)`}
            stroke="#A9D3BF"
            strokeOpacity=".28"
            strokeWidth=".45"
          />
        ))}
        <use
          href={`#${artworkId}-mark`}
          fill={`url(#${artworkId}-face)`}
          stroke="#E2F3E6"
          strokeWidth=".7"
        />
      </g>
    </svg>
  );
}
