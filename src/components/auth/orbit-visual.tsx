import { useTranslation } from 'react-i18next'

import { Logo } from '@/components/brand/logo'

export function OrbitVisual() {
  const { t } = useTranslation()

  return (
    <div className="orbit-auth-visual">
      <div className="orbit-auth-brand-lockup">
        <Logo className="orbit-auth-brand-mark" />
        <div className="orbit-auth-brand-copy">
          <p className="orbit-auth-brand-wordmark">{t('brand.name')}</p>
          <p className="orbit-auth-brand-sub">{t('brand.tagline')}</p>
        </div>
      </div>

      <div className="orbit-auth-orbital-stage">
        <svg
          viewBox="0 0 320 320"
          className="orbit-auth-orbital-svg"
          role="img"
          aria-label={t('auth.orbit.visualAlt')}
        >
          <defs>
            <linearGradient id="oa-orbit-line" x1="90" y1="90" x2="230" y2="230" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>
          </defs>

          <circle cx="160" cy="160" r="118" fill="none" stroke="#FFFFFF" strokeOpacity="0.08" strokeWidth="1" />
          <ellipse
            cx="160"
            cy="160"
            rx="124"
            ry="48"
            transform="rotate(-24 160 160)"
            fill="none"
            stroke="url(#oa-orbit-line)"
            strokeOpacity="0.7"
            strokeWidth="1.25"
          />
          <circle cx="160" cy="160" r="34" fill="none" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="1" />
          <g stroke="url(#oa-orbit-line)" strokeLinecap="round" fill="none">
            <path d="M146 176V161c0-7.7 6.3-14 14-14s14 6.3 14 14v15" strokeWidth="2.5" />
            <ellipse cx="160" cy="160" rx="18" ry="6.5" transform="rotate(-34 160 160)" strokeWidth="1.25" />
          </g>
          <circle cx="275" cy="132" r="2.5" fill="#22D3EE" />
        </svg>
      </div>

      <div className="orbit-auth-story">
        <p className="orbit-auth-eyebrow">{t('auth.orbit.eyebrow')}</p>
        <h2 className="orbit-auth-title">{t('auth.orbit.title')}</h2>
        <p className="orbit-auth-description">{t('auth.orbit.description')}</p>
      </div>
    </div>
  )
}
