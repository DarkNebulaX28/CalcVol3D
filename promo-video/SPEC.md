# CalcVol 3D — Launch Film Specification

GOAL:    Make a student or engineer immediately see that CalcVol 3D turns any multivariable equation or integral into a real interactive 3D solid, live cross-section, exact volume, and 5 guided steps — 100% offline.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps
TIME:    36.0 s x 30 fps = 1080 frames (cuts aligned to resolved BGM beat grid)
LOOK:
  - World 1 (Opening 0.0-4.5s): matte technical paper #ECEAE4, 48px drafting grid rgba(17,24,39,0.06), ink #111827, muted #4B5563, display math EB Garamond 700 124px, constraints IBM Plex Mono 500 34px.
  - World 2 (Live 3D Macro, Line Integrals, End Card): Obsidian #060913, surface #0D1322, ink #F8FAFC, muted #94A3B8, accent #38BDF8, display Outfit 800 84px (-0.03em tracking), body Inter 500 34px.
  - World 3 (Architectural Studio 9.0-21.5s, 26.5-31.5s): studio #F2F5FA, ink #0A0F1E, secondary #475569, accent #0284C7, slice accent #EA580C, upright flat titanium phone bezel (border-radius 52px, 12px anodized #111827, specular rgba(255,255,255,0.16), contact shadow 0 28px 68px rgba(10,15,30,0.22)), phone height 860px (NEVER tilted in 3D).
OBJECTS:
  - Static drafting equation block (triple integral + constraints + blinking cursor).
  - Real CalcVol 3D WebGL paraboloid capture (macro-solid.mp4).
  - Real CalcVol 3D mobile app captures inside upright anodized bezel (app-solid-slice.mp4, app-integrals.mp4, app-line.mp4, app-library.mp4, app-practice.mp4).
  - Official CalcVol 3D emblem (assets/logo.svg).
MOTION:
  - Entrances: expo.out / power4.out (14-20 frames), dead still once landed.
  - Camera/shear moves: power2.inOut (12-18 frames); paper break exit power3.in (9 frames).
  - Exits: 40-50% shorter than entrances, clean blur/wipe/clip transitions.
SHOTS:
  - s01-paper-hook (0.0-4.5s | f0-135): Paper hook "∭_E dV" + constraints + "Ecuaciones planas." -> "¿Y el sólido en 3D?", whip shear exit at 4.2-4.5s.
  - s02-solid-reveal (4.5-9.0s | f135-270): Full-bleed live WebGL macro-solid.mp4 pull-back (1.24->1.0) + "CalcVol 3D / De la ecuación al volumen", wipe to studio.
  - s03-slices-projections (9.0-15.5s | f270-465): Studio #F2F5FA, phone right playing app-solid-slice.mp4, copy left "Corta el sólido en vivo" + "A(c) · Proyecciones XY · XZ · YZ".
  - s04-integrals-steps (15.5-21.5s | f465-645): Studio #F2F5FA, phone left playing app-integrals.mp4, copy right "Integrales dobles y triples" + "Límites, Jacobiano y 5 pasos" + "V = 8π".
  - s05-line-integrals (21.5-26.5s | f645-795): Obsidian #060913, phone center-left playing app-line.mp4, copy right "Integrales de línea" + "Campos vectoriales en 3D · Trabajo".
  - s06-library-practice (26.5-31.5s | f795-945): Studio #F2F5FA, dual upright phones (app-library.mp4 + app-practice.mp4) staggered 120ms, header "12 sólidos clásicos · Práctica diagnóstica".
  - s07-endcard (31.5-36.0s | f945-1080): Obsidian #060913, official assets/logo.svg masked reveal + "CalcVol 3D" + "Cálculo Vectorial 3D · 100% Offline" + CTA "Disponible para Android · GitHub Releases", held still 33.5-36.0s.
BANNED:
  - dark void with small floating UI, glow/bloom/neon/orbs/particles, purple-blue mesh gradients, 3D-tilted phone frames, invented/mockup UI buttons, three cards in a row, docked corner logo, text moving while read, breathing/floating loops, generic fade-and-slide-up on every element.
QA:
  - Check frame 0 (populated paper hook), t=4.5s cut, t=6.0s macro WebGL, t=12.5s studio slice, t=18.5s integrals 8π, t=24.0s line integrals, t=29.0s dual phones, t=34.0s end card hold, plus 360px phone legibility sheet.
