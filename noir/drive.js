// Scroll-driven night drive: the car crosses the city and stops at one signal per job.
(() => {
  const drive = document.getElementById("drive");
  const stage = drive.querySelector(".stage");
  const plates = [...stage.querySelectorAll(".plate")];
  const street = stage.querySelector(".street");
  const signalsEl = stage.querySelector(".signals");
  const car = stage.querySelector(".car");
  const sprite = stage.querySelector(".car-sprite");
  const road = stage.querySelector(".road");
  const hero = stage.querySelector(".hero");
  const stops = [...stage.querySelectorAll(".stop")];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  const YEARS = ["2021", "2022", "2024", "2026"];
  const GAP = 1700;          // street px between signals
  const FIRST = 1300;        // street px of the first signal
  const signalX = YEARS.map((_, i) => FIRST + i * GAP);

  // Build the signals once.
  signalsEl.innerHTML = YEARS.map((y, i) => `
    <div class="signal" data-state="red" style="left:${signalX[i]}px">
      <span class="signal-year">${y}</span>
      <span class="signal-head"><i class="lamp lamp-r"></i><i class="lamp lamp-a"></i><i class="lamp lamp-g"></i></span>
      <span class="signal-pole"></span>
    </div>`).join("");
  const signals = [...signalsEl.children];

  // Car frames rendered in Blender: 4 side-on frames with the wheels a quarter spoke
  // apart (cycled while driving), then 19 frames of the turn toward the viewer.
  const DRIVE_FRAMES = Array.from({ length: 4 }, (_, i) => `assets/car-d${i}.webp`);
  const FRAMES = Array.from({ length: 19 }, (_, i) => `assets/car-t${String(i).padStart(2, "0")}.webp`);
  const SPIN_PX = 7;   // street px per wheel frame, about one wheel circumference per 28 frames
  [...DRIVE_FRAMES, ...FRAMES].forEach((src) => { const im = new Image(); im.src = src; });

  // Timeline: idle, then drive / hold at each signal, then the final turn.
  // Each hold is where a signal cycles red -> amber -> green and its job card shows.
  const IDLE = 0.06, TURN = 0.93;
  const span = (TURN - IDLE) / YEARS.length;     // drive + hold per signal
  const DRIVE = span * 0.5;                       // first half drives, second half holds

  function carFront() {
    const r = car.getBoundingClientRect();
    return r.left + r.width * 0.9;
  }

  function stateAt(p) {
    // returns world x of the car front plus which stop is active and how far through its hold we are
    let x = signalX[0] - 900, active = -1, hold = 0;
    if (p <= IDLE) return { x, active, hold };
    for (let i = 0; i < YEARS.length; i++) {
      const start = IDLE + i * span;
      const from = i === 0 ? signalX[0] - 900 : signalX[i - 1];
      const to = signalX[i] - 40;
      if (p < start + DRIVE) {
        const t = (p - start) / DRIVE;
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // ease in-out between signals
        return { x: from + (to - from) * e, active: i - 1, hold: 1, moving: true };
      }
      if (p < start + span) {
        return { x: to, active: i, hold: (p - start - DRIVE) / (span - DRIVE) };
      }
      x = to; active = i; hold = 1;
    }
    return { x, active, hold, turn: Math.min(1, (p - TURN) / (1 - TURN)) };
  }

  let frame = 0, lastP = -1;
  function render() {
    frame = 0;
    if (reduce.matches) return;
    const rect = drive.getBoundingClientRect();
    const total = drive.offsetHeight - innerHeight;
    const p = Math.min(1, Math.max(0, -rect.top / total));
    if (p === lastP) return;
    lastP = p;
    const s = stateAt(p);
    const offset = s.x - carFront();                 // street px scrolled past the left edge

    street.style.transform = `translate3d(${-offset}px,0,0)`;
    signalsEl.style.transform = `translate3d(${-offset}px,0,0)`;
    plates.forEach((pl) => { pl.style.backgroundPositionX = `${-offset * parseFloat(pl.dataset.depth)}px`; });
    road.style.backgroundPositionX = `${-offset}px`;

    hero.classList.toggle("is-gone", p > IDLE * 0.8);

    signals.forEach((sig, i) => {
      let st = "red";
      if (i < s.active || (i === s.active && s.hold >= 0.55)) st = "green";
      else if (i === s.active && s.hold >= 0.3) st = "amber";
      sig.dataset.state = st;
    });
    stops.forEach((el, i) => el.classList.toggle("is-on", i === s.active));

    const turnIdx = s.turn ? Math.round(s.turn * (FRAMES.length - 1)) : 0;
    const spin = ((Math.floor(offset / SPIN_PX) % 4) + 4) % 4;
    const want = turnIdx > 0 ? FRAMES[turnIdx] : DRIVE_FRAMES[spin];
    if (!sprite.src.endsWith(want)) sprite.src = want;
    car.classList.toggle("is-turning", turnIdx > 0);
    car.style.transform = s.moving ? `translateY(${Math.sin(p * 900) * 1.2}px)` : "";
  }

  const schedule = () => { if (!frame) frame = requestAnimationFrame(render); };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", () => { lastP = -1; schedule(); });
  reduce.addEventListener("change", () => { lastP = -1; schedule(); });
  render();

  // Reduced motion: show every signal green and every card, no scroll-driven drive.
  if (reduce.matches) {
    signals.forEach((s) => (s.dataset.state = "green"));
    stops.forEach((s) => s.classList.add("is-on"));
  }
})();
