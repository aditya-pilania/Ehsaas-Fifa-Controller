---
name: "PitchGlass"
description: "Apple Liquid Glass meets FC Mobile tactile ergonomics for a wireless PC football controller."
---

## Overview

PitchGlass is a wireless PC football controller system designed for phones and tablets in landscape orientation. It blends Apple's Liquid Glass material language—translucent frosted surfaces, crisp specular edge highlights, and depth-layered refraction—with the immediate, thumb-first arcade ergonomics of FC Mobile. The interface stays dark-first and low-glare so players can keep their eyes on the PC monitor while feeling confident thumb anchors, clear action differentiation, and live PC connection telemetry.

## Colors

The color system pairs a deep stadium-night neutral canvas with electric system blue for primary connection and navigation states, pitch emerald for pass/confirm actions, and warm amber-gold for high-impact shooting and skill triggers. Semantic light and dark roles ensure WCAG AA contrast across both HUD overlays and configuration sheets.

```yaml
colors:
  pitch-emerald: "#30D158"
  liquid-cyan: "#32ADE6"
  gold-shoot: "#FF9F0A"
  crimson-tackle: "#FF453A"
  light:
    primary: "#005AB3"
    on-primary: "#FFFFFF"
    primary-container: "#0073E0"
    on-primary-container: "#FEFCFF"
    secondary: "#006E26"
    on-secondary: "#FFFFFF"
    secondary-container: "#64FD7D"
    on-secondary-container: "#007328"
    tertiary: "#845000"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#A66600"
    on-tertiary-container: "#FFFBFF"
    error: "#BD0E12"
    on-error: "#FFFFFF"
    error-container: "#FFDAD5"
    on-error-container: "#930007"
    background: "#FCF8FB"
    on-background: "#1B1B1D"
    surface: "#FCF8FB"
    surface-dim: "#DCD9DC"
    surface-bright: "#FCF8FB"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F6F3F5"
    surface-container: "#F0EDEF"
    surface-container-high: "#EAE7EA"
    surface-container-highest: "#E4E2E4"
    on-surface: "#1B1B1D"
    surface-variant: "#DDE2F3"
    on-surface-variant: "#414754"
    outline: "#717786"
    outline-variant: "#C0C6D6"
    inverse-surface: "#303032"
    inverse-on-surface: "#F3F0F2"
    inverse-primary: "#AAC7FF"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#AAC7FF"
    on-primary: "#003064"
    primary-container: "#3E90FF"
    on-primary-container: "#001E43"
    secondary: "#47E266"
    on-secondary: "#003910"
    secondary-container: "#09BF49"
    on-secondary-container: "#004615"
    tertiary: "#FFB868"
    on-tertiary: "#482900"
    tertiary-container: "#CE7F00"
    on-tertiary-container: "#301A00"
    error: "#FFB4AA"
    on-error: "#690004"
    error-container: "#930007"
    on-error-container: "#FFDAD5"
    background: "#131315"
    on-background: "#E4E2E4"
    surface: "#131315"
    surface-dim: "#131315"
    surface-bright: "#39393B"
    surface-container-lowest: "#0E0E10"
    surface-container-low: "#1B1B1D"
    surface-container: "#1F1F21"
    surface-container-high: "#2A2A2C"
    surface-container-highest: "#353437"
    on-surface: "#E4E2E4"
    surface-variant: "#414754"
    on-surface-variant: "#C0C6D6"
    outline: "#8B91A0"
    outline-variant: "#414754"
    inverse-surface: "#E4E2E4"
    inverse-on-surface: "#303032"
    inverse-primary: "#005DB8"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

**Montserrat** drives action labels, button callouts, and HUD headers with crisp geometric precision. **Ubuntu** handles status descriptions and secondary controls cleanly at small sizes. **Source Code Pro** renders live telemetry—ping latency in milliseconds, input polling rate, and PC IP/port identifiers—in tabular monospace.

```yaml
typography:
  display-lg:
    fontFamily: "Montserrat"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Montserrat"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Montserrat"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Montserrat"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Montserrat"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  body-md:
    fontFamily: "Ubuntu"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Montserrat"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  label-sm:
    fontFamily: "Ubuntu"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The in-match controller uses a **Safe-Zone Ergonomic Split** in landscape orientation: a top floating Liquid Glass status pill (`z-20`), a left-third thumb zone dedicated to the floating virtual analog stick and directional ring, a quiet center zone reserved for quick-tactics and mode toggles, and a right-third arc cluster for the four FC Mobile primary action pads (Shoot, Pass, Through, Sprint/Tackle) plus secondary shoulder triggers. Spacing follows a strict 4px/8px grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  safe-inset: 20px
```

## Elevation & Depth

Depth is achieved through **Liquid Glass refraction** rather than opaque drop shadows. Interactive pads and floating HUD pills use translucent dark-tinted glass (`backdrop-blur-xl` / `backdrop-blur-md`), subtle 1px inner specular top highlights (`border-white/20` or `outline-variant`), and soft ambient under-glows only on active or primary-action states. Background stadium floodlight bokeh sits behind the glass layer so movement and translucency remain tangible.

## Shapes

Circular pads (`rounded-full`) anchor every thumb-targeted control—the analog stick base, thumb cap, and the 4-button action arc—mirroring physical analog hardware and FC Mobile touch targets. Top HUD bars, tactical pills, and shoulder triggers use full pill capsules (`rounded-full`) or soft squircles (`rounded-xl`, `rounded-lg`) for modal/drawer sheets.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 16px
  lg: 24px
  xl: 32px
  full: 9999px
```

## Motion & Micro-interaction

Controller feedback must feel instantaneous. Touch-down states on action buttons and thumbstick rings compress within `80ms` (`scale-95`), while mode switches (Attacking vs. Defending button labels) cross-fade over `160ms`. All animations use `transform` and `opacity` only and respect `prefers-reduced-motion`.

```yaml
motion:
  pad-press:
    duration: 80ms
    delay: 0ms
    timingFunction: ease-out
  mode-swap:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  hud-reveal:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Crisp, athletic, and zero-friction. Every label is an immediate verb or tactical cue (`PASS`, `SHOOT`, `THROUGH`, `SPRINT`, `TACKLE`, `SWITCH`).
- **Capitalisation:** Uppercase `label-lg` for primary pad action callouts; sentence case for HUD status and settings.
- **Telemetry:** Always show live connection state (`PC Connected · 4 ms · 250 Hz`), battery percentage, and active tactical mentality (`Balanced`, `Attacking`, `Ultra Defending`) using `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Toggle** → `@components/toggle.html` — `toggle-standard`, `toggle-label`, `toggle-description`
