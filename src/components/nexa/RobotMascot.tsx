export function RobotMascot() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 210"
      fill="none"
      className="nexa-robot-float h-28 w-28 shrink-0 sm:h-36 sm:w-36"
    >
      <defs>
        <linearGradient
          id="nexa-robot-head"
          x1="65"
          y1="36"
          x2="155"
          y2="100"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#D8CCFF" />
          <stop offset="1" stopColor="#8B7BDE" />
        </linearGradient>
        <linearGradient
          id="nexa-robot-body"
          x1="75"
          y1="105"
          x2="146"
          y2="166"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#B9ACF5" />
          <stop offset="1" stopColor="#786BC1" />
        </linearGradient>
        <linearGradient
          id="nexa-robot-glass"
          x1="75"
          y1="44"
          x2="145"
          y2="93"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#252441" />
          <stop offset="1" stopColor="#171A30" />
        </linearGradient>
        <filter
          id="nexa-robot-glow"
          x="75"
          y="52"
          width="70"
          height="32"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      <ellipse cx="110" cy="183" rx="54" ry="9" fill="#080A16" fillOpacity=".42" />
      <circle cx="110" cy="112" r="77" fill="#9B8AFB" fillOpacity=".06" />

      <g className="nexa-robot-float">
        <path d="M110 36V25" stroke="#A99AF1" strokeWidth="5" strokeLinecap="round" />
        <circle cx="110" cy="21" r="6" fill="#66E5E5" />
        <circle cx="110" cy="21" r="10" fill="#66E5E5" fillOpacity=".15" />

        <path
          d="M78 122L57 139L55 153"
          stroke="#A99AF1"
          strokeWidth="11"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="55" cy="155" r="7" fill="#C5B9FF" />
        <g className="nexa-robot-wave">
          <path
            d="M142 122L163 137L168 150"
            stroke="#A99AF1"
            strokeWidth="11"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="170" cy="154" r="7" fill="#C5B9FF" />
          <path
            d="M171 143L176 138M176 149L183 147M170 160L175 165"
            stroke="#66E5E5"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>

        <path d="M91 158L87 178" stroke="#A99AF1" strokeWidth="12" strokeLinecap="round" />
        <path d="M129 158L133 178" stroke="#A99AF1" strokeWidth="12" strokeLinecap="round" />
        <path d="M76 180H94M126 180H144" stroke="#C5B9FF" strokeWidth="9" strokeLinecap="round" />

        <rect x="73" y="103" width="74" height="62" rx="23" fill="url(#nexa-robot-body)" />
        <path
          d="M91 113H129"
          stroke="#E8E2FF"
          strokeOpacity=".38"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="99" y="127" width="22" height="20" rx="7" fill="#292844" />
        <circle cx="110" cy="137" r="4" fill="#66E5E5" />
        <path
          d="M103 153H117"
          stroke="#EEE9FF"
          strokeOpacity=".5"
          strokeWidth="2"
          strokeLinecap="round"
        />

        <rect x="65" y="36" width="90" height="68" rx="25" fill="url(#nexa-robot-head)" />
        <path
          d="M83 43H137"
          stroke="#FFF"
          strokeOpacity=".38"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="73" y="45" width="74" height="49" rx="18" fill="url(#nexa-robot-glass)" />
        <ellipse
          cx="94"
          cy="69"
          rx="8"
          ry="9"
          fill="#70F0ED"
          fillOpacity=".68"
          filter="url(#nexa-robot-glow)"
        />
        <ellipse
          cx="126"
          cy="69"
          rx="8"
          ry="9"
          fill="#70F0ED"
          fillOpacity=".68"
          filter="url(#nexa-robot-glow)"
        />
        <rect
          className="nexa-robot-blink"
          x="88"
          y="61"
          width="12"
          height="16"
          rx="6"
          fill="#8AF8F0"
        />
        <rect
          className="nexa-robot-blink"
          x="120"
          y="61"
          width="12"
          height="16"
          rx="6"
          fill="#8AF8F0"
        />
        <path d="M104 84H116" stroke="#C5B9FF" strokeWidth="3" strokeLinecap="round" />

        <circle cx="68" cy="72" r="4" fill="#66E5E5" />
        <circle cx="152" cy="72" r="4" fill="#66E5E5" />
      </g>
    </svg>
  );
}
