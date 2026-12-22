# Subham Raghav — portfolio

Two static sites, no build step.

## `/` — the main site
- `index.html`, `styles.css`, `site.js`, `motion.js`: signal-orange portfolio with a cut-out photo hero.
- `vendor/`: GSAP 3.13 and ScrollTrigger, served locally (scroll animations, custom cursor, ticker).
- `assets/`: portrait, scene photo, favicon, resume PDF.

## `/noir/` — the night-drive version
Scrolling drives a car through a night city, stopping at one traffic signal per job.
- `noir/index.html`, `styles.css`, `drive.js`, `contact.js`, `rain.js`.
- `noir/assets/`: city layers and car frames rendered in Blender.
- `blender/render_city_v2.py`: the realistic Cycles renders (city, wet road, car), headless; `blender/render_city.py` is the first, simpler version:
  `blender -b --factory-startup -P blender/render_city_v2.py -- blender/out2 plates|road|car|post`
