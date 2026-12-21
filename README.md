# Subham Raghav — portfolio

A static site: scrolling drives a car through a night city, stopping at one traffic signal per job.

- `index.html`, `styles.css`, `drive.js`: the whole site, no build step.
- `assets/`: city layers and car frames rendered in Blender, plus the resume PDF.
- `blender/render_city.py`: recreates every render, headless:
  `blender -b --factory-startup -P blender/render_city.py -- blender/out`
