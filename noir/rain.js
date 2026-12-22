// Rain over the street: thin streaks plus small splashes on the road.
// Off for visitors who ask for reduced motion; paused while off screen or in a hidden tab.
(() => {
  const stage = document.querySelector(".stage");
  const road = stage && stage.querySelector(".road");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  if (!stage || !road) return;

  const cvs = document.createElement("canvas");
  cvs.className = "rain";
  cvs.setAttribute("aria-hidden", "true");
  stage.insertBefore(cvs, stage.querySelector(".hero"));
  const ctx = cvs.getContext("2d");

  let w = 0, h = 0, dpr = 1, drops = [], splashes = [], visible = true, raf = 0, last = 0;
  let lastY = scrollY, wind = 0;

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = stage.clientWidth; h = stage.clientHeight;
    cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(220, (w * h) / 6500));
    drops = Array.from({ length: n }, () => spawn(true));
  }

  function spawn(anyY) {
    const z = Math.random();               // 0 far, 1 near
    return {
      x: Math.random() * (w + 200) - 100,
      y: anyY ? Math.random() * h : -40 - Math.random() * 200,
      z,
      len: 10 + z * 22,
      v: 700 + z * 900,                    // px per second
      a: 0.2 + z * 0.4,
    };
  }

  function frame(t) {
    raf = 0;
    if (!visible || reduce.matches) { ctx.clearRect(0, 0, w, h); return; }
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    const roadTop = road.offsetTop;
    // scrolling forward drives the car into the rain: streaks lean back
    const dy = scrollY - lastY; lastY = scrollY;
    wind += (Math.max(-1, Math.min(1, dy / 40)) - wind) * 0.08;
    const slant = 0.18 + wind * 0.35;

    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    for (const d of drops) {
      d.y += d.v * dt; d.x -= d.v * dt * slant;
      const floor = roadTop + (h - roadTop) * (0.15 + d.z * 0.8);
      if (d.y > floor) {
        if (d.z > 0.35 && splashes.length < 60) splashes.push({ x: d.x, y: floor, r: 0, life: 1, z: d.z });
        Object.assign(d, spawn(false));
        continue;
      }
      ctx.strokeStyle = `rgba(190, 205, 230, ${d.a})`;
      ctx.lineWidth = 0.8 + d.z * 1.3;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.len * slant, d.y - d.len);
      ctx.stroke();
    }
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      s.life -= dt * 3.2; s.r += dt * (18 + s.z * 22);
      if (s.life <= 0) { splashes.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(200, 210, 230, ${s.life * 0.35})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r, s.r * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    raf = requestAnimationFrame(frame);
  }

  function start() { if (!raf && visible && !reduce.matches) { last = 0; raf = requestAnimationFrame(frame); } }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; start(); }).observe(stage);
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; start(); });
  reduce.addEventListener("change", () => { if (reduce.matches) ctx.clearRect(0, 0, w, h); start(); });
  new ResizeObserver(size).observe(stage);
  size(); start();
})();
