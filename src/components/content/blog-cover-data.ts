import { BRAND_PALETTE } from '@/lib/brand-tokens'

function hashSeed(value: string): number {
  let hash = 2166136261
  for (const character of value) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  }
  return hash >>> 0
}

export function blogCoverDataUri(seed: string, title: string): string {
  const hash = hashSeed(seed || title)
  const rotation = hash % 150
  const centerX = 390 + (hash % 110)
  const centerY = 170 + ((hash >>> 6) % 120)
  const rx = 110 + ((hash >>> 12) % 95)
  const ry = 34 + ((hash >>> 18) % 32)
  const primary = hash % 2 === 0 ? BRAND_PALETTE.gateViolet : BRAND_PALETTE.cyan
  const secondary = hash % 2 === 0 ? BRAND_PALETTE.cyan : BRAND_PALETTE.glow
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="${BRAND_PALETTE.void}"/><path d="M${centerX - 115} 360V${centerY + 25}C${centerX - 115} ${centerY - 94} ${centerX - 49} ${centerY - 150} ${centerX} ${centerY - 150}S${centerX + 115} ${centerY - 94} ${centerX + 115} ${centerY + 25}V360" fill="none" stroke="${primary}" stroke-opacity=".8" stroke-width="2"/><ellipse cx="${centerX}" cy="${centerY}" rx="${rx}" ry="${ry}" transform="rotate(${rotation} ${centerX} ${centerY})" fill="none" stroke="${primary}"/><ellipse cx="${centerX}" cy="${centerY}" rx="${rx}" ry="${ry}" transform="rotate(${rotation + 72} ${centerX} ${centerY})" fill="none" stroke="${secondary}"/><circle cx="${centerX}" cy="${centerY}" r="7" fill="${secondary}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export function blogCoverParameters(value: string) {
  const hash = hashSeed(value)
  return {
    hash,
    rotation: hash % 150,
    centerX: 390 + (hash % 110),
    centerY: 170 + ((hash >>> 6) % 120),
    rx: 110 + ((hash >>> 12) % 95),
    ry: 34 + ((hash >>> 18) % 32),
    primary: hash % 2 === 0 ? 'var(--color-gate-violet)' : 'var(--color-cyan)',
    secondary: hash % 2 === 0 ? 'var(--color-cyan)' : 'var(--color-glow)',
  }
}
