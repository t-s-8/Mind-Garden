# Mind Garden — Design Tokens ("Herbarium")

Warm printed-paper UI with Fraunces display serif, Inter UI grotesk, deep moss primary, and a single persimmon accent wrapped around a dark golden-hour 3D world.

## Palette
- Paper: `#F7F3EA` (`--color-paper`), `#EFE8DA` (`--color-paper-2`), `#FFFDF8` (`--color-card`)
- Ink: `#191713` (`--color-ink`), `#55504A` (`--color-ink-2`), `#8B8478` (`--color-ink-3`)
- Lines: `#E2D9C8` (`--color-line`), `#CFC3AD` (`--color-line-strong`)
- Primary: `#2C5340` (`--color-moss`), hover `#22422F` (`--color-moss-hover`), soft `#DCE7DE` (`--color-moss-soft`)
- Accent (max 3 per screen: active filter dot/outline, focus ring, streak highlight): `#C75B39` (`--color-persimmon`)
- Warm highlight: `#DFAE4E` (`--color-gold`)
- Mood pairs:
  - Radiant: `#E7EFDF` / `#33502F`
  - Steady: `#E3EDEA` / `#2B4A43`
  - Tender: `#F2E7DA` / `#6B4A2F`
  - Heavy: `#EFE2E0` / `#5B3835`
- 3D world (inside canvas frame only): `#16241D` top, `#0D1712` bottom, `#14211B` fog

## Typography
- Display & entry text: `Fraunces` (400, 500 only, optical sizing on)
- UI & prose: `Inter` (400, 500, 600)
- `label`: 11px uppercase, 600, `+0.08em` tracking (the only uppercase style)
- `stat`: Fraunces tabular-nums

## Elevation & Motion
- Borders: `1px solid var(--color-line)`
- Resting card: `--shadow-card`; hovered card: `--shadow-lift`
- Blur allowed only on sticky header (`rgba(247,243,234,.88)` + `blur(10px)`)
- Easing: `--ease-out`, `--ease-state`
- Respects `prefers-reduced-motion: reduce`
