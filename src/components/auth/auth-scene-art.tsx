/**
 * Brand depth scene for the login panel: a shaded solid arch tube standing on
 * a floor disc with a contact shadow, plus orbit rings and satellites.
 * Pure SVG gradients (no blur filters), so shading stays crisp at 360–1440px.
 * Palette is strictly Gate Violet → Quantum Cyan with Glow highlights.
 */
export function AuthSceneArt() {
  const archCenter = 'M78 470 V236 C78 128 136 66 210 66 C284 66 342 128 342 236 V470'
  const archSheen = 'M91 462 V239 C91 140 144 81 210 81 C276 81 329 140 329 239 V462'

  return (
    <svg
      className="orbit-auth-brand-art orbit-auth-scene"
      viewBox="0 0 420 520"
      preserveAspectRatio="xMidYMax meet"
      fill="none"
      role="img"
      aria-label=""
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="authTube" x1="60" y1="60" x2="360" y2="470" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#C4B5FD" />
          <stop offset="0.28" stopColor="#A78BFA" />
          <stop offset="0.58" stopColor="#7C3AED" />
          <stop offset="0.82" stopColor="#6D28D9" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
        <linearGradient id="authTubeShade" x1="210" y1="66" x2="210" y2="470" gradientUnits="userSpaceOnUse">
          <stop offset="0.55" stopColor="#05060A" stopOpacity="0" />
          <stop offset="1" stopColor="#05060A" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="authOrbit" x1="60" y1="210" x2="360" y2="290" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#22D3EE" />
          <stop offset="1" stopColor="#A78BFA" />
        </linearGradient>
        <radialGradient id="authFloor" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#7C3AED" stopOpacity="0.38" />
          <stop offset="0.5" stopColor="#22D3EE" stopOpacity="0.12" />
          <stop offset="1" stopColor="#7C3AED" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="authShadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#05060A" stopOpacity="0.85" />
          <stop offset="0.55" stopColor="#05060A" stopOpacity="0.4" />
          <stop offset="1" stopColor="#05060A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="authCore" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#EDE9FE" />
          <stop offset="0.45" stopColor="#A78BFA" />
          <stop offset="1" stopColor="#7C3AED" />
        </radialGradient>
        <radialGradient id="authSatellite" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#ECFEFF" />
          <stop offset="0.5" stopColor="#22D3EE" />
          <stop offset="1" stopColor="#0E7490" />
        </radialGradient>
      </defs>

      {/* Floor disc + blurred-free contact shadow */}
      <ellipse cx="210" cy="476" rx="178" ry="36" fill="url(#authFloor)" />
      <ellipse cx="210" cy="473" rx="130" ry="15" fill="url(#authShadow)" />
      <ellipse cx="210" cy="476" rx="178" ry="36" stroke="url(#authOrbit)" strokeWidth="1.25" strokeOpacity="0.55" />
      <ellipse cx="210" cy="476" rx="122" ry="22" stroke="#A78BFA" strokeWidth="1" strokeOpacity="0.2" />

      {/* Solid arch tube: violet halo, gradient body, floor shading, inner sheen */}
      <path d={archCenter} stroke="#7C3AED" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" opacity="0.16" />
      <path d={archCenter} stroke="url(#authTube)" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
      <path d={archCenter} stroke="url(#authTubeShade)" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
      <path d={archSheen} stroke="#FFFFFF" strokeOpacity="0.26" strokeWidth="2.2" strokeLinecap="round" />

      {/* Leg collars sitting on the floor line */}
      <ellipse cx="78" cy="471" rx="17" ry="5.5" fill="#0C0E18" stroke="#A78BFA" strokeOpacity="0.75" strokeWidth="1.5" />
      <ellipse cx="342" cy="471" rx="17" ry="5.5" fill="#0C0E18" stroke="#22D3EE" strokeOpacity="0.7" strokeWidth="1.5" />

      {/* Primary orbit with satellite */}
      <g transform="rotate(-18 210 250)">
        <ellipse cx="210" cy="250" rx="150" ry="54" stroke="url(#authOrbit)" strokeWidth="1.6" strokeOpacity="0.85" />
        <circle cx="353" cy="267" r="9.5" fill="#22D3EE" opacity="0.18" />
        <circle cx="353" cy="267" r="5" fill="url(#authSatellite)" stroke="#ECFEFF" strokeWidth="1" />
      </g>

      {/* Secondary orbit with a smaller Glow satellite */}
      <g transform="rotate(26 210 250)">
        <ellipse cx="210" cy="250" rx="118" ry="40" stroke="#A78BFA" strokeWidth="1.25" strokeOpacity="0.42" />
        <circle cx="99" cy="236" r="6.5" fill="#A78BFA" opacity="0.2" />
        <circle cx="99" cy="236" r="3.4" fill="#A78BFA" />
      </g>

      {/* Core */}
      <circle cx="210" cy="250" r="27" fill="#7C3AED" opacity="0.16" />
      <circle cx="210" cy="250" r="14" stroke="#A78BFA" strokeWidth="1" strokeOpacity="0.55" />
      <circle cx="210" cy="250" r="7" fill="url(#authCore)" />

      {/* Sparse brand stars */}
      <circle cx="118" cy="150" r="2" fill="#22D3EE" opacity="0.7" />
      <circle cx="312" cy="132" r="1.6" fill="#A78BFA" opacity="0.8" />
      <circle cx="300" cy="392" r="1.8" fill="#22D3EE" opacity="0.55" />
    </svg>
  )
}
