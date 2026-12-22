# Subham Raghav — portfolio

Two static sites, no build step.

## `/` — the main site
- `index.html`, `styles.css`, `site.js`, `motion.js`: signal-orange portfolio with a cut-out photo hero.
- `chat.js`: "Ask about me" resume assistant. Runs in the browser, answers only from the resume (topics + per-technology lookup); edit the `T`, `TECH` and `UNKNOWN` lists to change answers, then run `node tests/chat.test.js` (300+ questions).
- `vendor/`: GSAP 3.13 and ScrollTrigger, served locally (scroll animations, custom cursor, ticker).
- `assets/`: portrait, scene photo, favicon, resume PDF.

## `/noir/` — the night-drive version
Scrolling drives a car through a night city, stopping at one traffic signal per job.
- `noir/index.html`, `styles.css`, `drive.js`, `contact.js`, `rain.js`.
- `noir/assets/`: city layers and car frames rendered in Blender.
- `blender/render_city_v2.py`: the realistic Cycles renders (city, wet road, car), headless; `blender/render_city.py` is the first, simpler version:
  `blender -b --factory-startup -P blender/render_city_v2.py -- blender/out2 plates|road|car|post`

## Resume assistant model

`chat.js` answers questions with a small intent classifier trained on the resume, blended with keyword and tool matching. Answers are fixed text from the resume; the model only decides which one fits.

- Training data: `nlp/intents.js` (example questions per intent, including an out-of-scope class).
- Train: `node nlp/train.js` (augments the data, trains softmax regression on word, word-pair and character-trigram features, prunes and fine-tunes, writes `assets/intent-model.json`, prints accuracy on unseen questions).
- Test: `node tests/chat.test.js` (300+ questions in `tests/cases.js`; `NO_MODEL=1` tests keyword matching alone).
