// Motion for the portfolio. GSAP + ScrollTrigger drive the authored moments; everything is
// visible by default, so if the scripts fail to load, the page still reads correctly.
//
// Thesis: one focal entrance (the hero assembles: portrait rises, name lands letter by letter,
// the webhook handler "runs" line by line and returns 200 OK). After that, motion only explains:
// numbers count to their value, the experience line fills as you read down the years, a ledger
// rule draws under each project, and the hero comes apart in depth as you scroll away.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- helpers that work with or without GSAP ---------- */

  // Split text nodes into word masks, keeping inline elements like <em>.
  function splitWords(el) {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span");
            w.className = "w";
            const i = document.createElement("span");
            i.textContent = part;
            w.appendChild(i);
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    walk(el);
    el.querySelectorAll(".w").forEach((w) => w.setAttribute("aria-hidden", "true"));
    return el.querySelectorAll(".w > span");
  }

  function splitChars(el) {
    const text = el.textContent;
    el.setAttribute("aria-label", text);
    el.textContent = "";
    return [...text].map((c) => {
      const s = document.createElement("span");
      s.className = "ch";
      s.setAttribute("aria-hidden", "true");
      s.textContent = c;
      el.appendChild(s);
      return s;
    });
  }

  // Parse "~5,000+", "10K+", "−90%", "5.5" into parts we can count through.
  function parseNum(str) {
    const m = str.match(/^(.*?)(\d[\d,]*\.?\d*)(.*)$/s);
    if (!m) return null;
    const raw = m[2];
    return { pre: m[1], value: parseFloat(raw.replace(/,/g, "")), decimals: (raw.split(".")[1] || "").length,
             comma: raw.includes(","), post: m[3] };
  }
  const fmt = (n, p) => {
    let s = n.toFixed(p.decimals);
    if (p.comma) s = Number(s).toLocaleString("en-US", { minimumFractionDigits: p.decimals });
    return p.pre + s + p.post;
  };

  /* ---------- nav: active-section indicator (state, works without GSAP) ---------- */
  const nav = document.querySelector(".bar-nav");
  const ind = document.querySelector(".bar-ind");
  if (nav && ind && "IntersectionObserver" in window) {
    const links = [...nav.querySelectorAll("a")];
    const place = (a) => {
      if (!a) { ind.style.opacity = "0"; return; }
      ind.style.opacity = "1";
      ind.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth})`;
      links.forEach((l) => l.toggleAttribute("aria-current", l === a));
    };
    const vis = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => vis.set(e.target.id, e.intersectionRatio));
      let best = null, r = 0;
      vis.forEach((v, id) => { if (v > r) { r = v; best = id; } });
      place(r > 0.05 ? links.find((l) => l.hash === "#" + best) : null);
    }, { threshold: [0, 0.1, 0.25, 0.5, 0.75] });
    links.forEach((l) => { const s = document.querySelector(l.hash); if (s) io.observe(s); });
  }

  /* ---------- magnetic primary buttons (fine pointers only) ---------- */
  function magnet(el, strength = 0.3) {
    if (!fine || reduce) return;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * strength;
      const y = (e.clientY - r.top - r.height / 2) * strength;
      el.style.transition = "transform .2s var(--ease-out)";
      el.style.transform = `translate(${x}px, ${y}px)`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.transition = "transform .45s var(--ease-out)";
      el.style.transform = "";
    });
  }
  document.querySelectorAll(".btn-orange, .talk, .bar-cta").forEach((b) => magnet(b, b.classList.contains("talk") ? 0.15 : 0.3));

  /* ---------- text roll on links: the label slides up and a copy replaces it ---------- */
  document.querySelectorAll(".bar-nav a, .foot ul a, .btn-orange, .bar-cta").forEach((a) => {
    const t = a.textContent.trim();
    if (!t || a.querySelector(".roll")) return;
    a.setAttribute("aria-label", t);
    const roll = document.createElement("span");
    roll.className = "roll";
    roll.setAttribute("aria-hidden", "true");
    const inner = document.createElement("span");
    inner.dataset.t = t;
    inner.textContent = t;
    roll.appendChild(inner);
    a.textContent = "";
    a.appendChild(roll);
  });

  /* ---------- custom cursor: a dot that tracks exactly, a ring that follows ---------- */
  const cur = document.querySelector(".cursor");
  if (cur && fine) {
    const dot = cur.querySelector(".cursor-dot"), ring = cur.querySelector(".cursor-ring"), label = cur.querySelector(".cursor-label");
    document.documentElement.classList.add("has-cursor");
    cur.classList.add("is-hidden");
    let mx = -100, my = -100, rx = -100, ry = -100, raf = 0;
    const follow = reduce ? 1 : 0.2;
    const tick = () => {
      rx += (mx - rx) * follow; ry += (my - ry) * follow;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = Math.abs(mx - rx) + Math.abs(my - ry) > 0.2 ? requestAnimationFrame(tick) : 0;
    };
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      if (rx < -50) { rx = e.clientX; ry = e.clientY; }
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      cur.classList.remove("is-hidden");
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
    document.addEventListener("pointerover", (e) => {
      const t = e.target.closest("[data-cursor], a, button");
      const text = t && t.dataset.cursor;
      cur.classList.toggle("is-label", !!text);
      cur.classList.toggle("is-link", !!t && !text);
      cur.classList.toggle("on-dark", !!e.target.closest(".contact, .b-dark, .foot-base"));
      if (text) label.textContent = text;
    });
    document.addEventListener("pointerdown", () => cur.classList.add("is-down"));
    document.addEventListener("pointerup", () => cur.classList.remove("is-down"));
    document.documentElement.addEventListener("pointerleave", () => cur.classList.add("is-hidden"));
  }

  /* ---------- GSAP ---------- */
  const g = window.gsap, ST = window.ScrollTrigger;
  if (!g || !ST || reduce) return; // static page is complete without this
  g.registerPlugin(ST);
  document.documentElement.classList.add("motion");

  const EASE = "expo.out"; // close to cubic-bezier(0.16, 1, 0.3, 1)

  /* 1. Focal entrance: the hero assembles */
  const nameEl = document.querySelector(".name .line > span");
  const chars = nameEl ? splitChars(nameEl) : [];
  const ghost = document.querySelector(".ghost");
  const portrait = document.querySelector(".portrait");
  const lines = document.querySelectorAll(".code-card .ln");
  const state = document.querySelector(".code-state");

  const intro = g.timeline({ defaults: { ease: EASE } });
  intro
    .from(ghost, { xPercent: 8, opacity: 0, duration: 1.4 }, 0)
    .from(portrait, { yPercent: 22, opacity: 0, duration: 1.3, clearProps: "opacity" }, 0.05)
    .from(portrait.querySelector("img"), { scale: 1.12, duration: 1.6, transformOrigin: "50% 30%" }, 0.05)
    .from(chars, { yPercent: 110, duration: 0.9, stagger: 0.045 }, 0.25)
    .from(".hero-claim", { y: 16, opacity: 0, duration: 0.7 }, 0.45)
    .from(".hero-meta", { y: 12, opacity: 0, duration: 0.6 }, 0.55)
    .from(".code-card", { y: 30, opacity: 0, rotate: -5, duration: 0.9 }, 0.5)
    .from(lines, { opacity: 0, x: -8, duration: 0.35, stagger: 0.09, ease: "power2.out" }, 0.8)
    .from(state, { opacity: 0, scale: 0.9, duration: 0.3, ease: "back.out(2)" }, ">-0.05")
    .from(".talk", { y: 20, opacity: 0, duration: 0.6 }, 0.9);

  /* 2. The hero comes apart in depth as you scroll away (scrubbed) */
  const hero = document.querySelector(".hero");
  const depth = g.timeline({ scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 0.6 } });
  depth
    .to(ghost, { xPercent: -14, ease: "none" }, 0)
    .to(portrait, { yPercent: -10, ease: "none" }, 0)
    .to(".name", { yPercent: -35, ease: "none" }, 0)
    .to(".code-card", { yPercent: -60, rotate: 3, ease: "none" }, 0)
    .to(".grid-lines", { opacity: 0, ease: "none" }, 0);

  // Each section is set up on its own: if one throws (a ScrollTrigger created mid-refresh can), the rest still run,
  // and anything a failed section had already hidden is shown again.
  const safe = (name, fn, undo) => {
    try { fn(); } catch (err) { console.warn(`motion: section ${name} skipped`, err); if (undo) undo(); }
  };

  /* 3. Section headlines: words rise out of their masks once */
  safe("3", () => {
    document.querySelectorAll(".big").forEach((h) => {
      const words = splitWords(h);
      g.from(words, {
        yPercent: 105, duration: 0.9, ease: EASE, stagger: 0.05,
        scrollTrigger: { trigger: h, start: "top 85%", once: true },
      });
    });
  });

  /* 4. The hillside photo opens up as it scrolls into view */
  safe("4", () => {
    const scene = document.querySelector(".scene");
    if (scene) {
      g.fromTo(scene, { clipPath: "inset(6% 7% 6% 7% round 28px)" }, {
        clipPath: "inset(0% 0% 0% 0% round 20px)", ease: "none",
        scrollTrigger: { trigger: scene, start: "top 95%", end: "center 55%", scrub: 0.6 },
      });
      g.fromTo(scene.querySelector("img"), { scale: 1.18, yPercent: -4 }, {
        scale: 1, yPercent: 4, ease: "none",
        scrollTrigger: { trigger: scene, start: "top bottom", end: "bottom top", scrub: 0.6 },
      });
    }
  });

  /* 5. Numbers count to their value when they arrive */
  safe("5", () => {
    document.querySelectorAll(".stats dd, .panel dd, .b-big").forEach((dd) => {
      const target = dd.querySelector("i") ? dd.firstChild : dd; // keep the orange "+"
      const node = target.nodeType === 3 ? target : null;
      const text = node ? node.textContent : dd.textContent;
      const p = parseNum(text.trim());
      if (!p) return;
      const obj = { v: 0 };
      const write = () => { const s = fmt(obj.v, p); if (node) node.textContent = s; else dd.textContent = s; };
      dd.setAttribute("aria-label", dd.textContent.trim());
      g.to(obj, {
        v: p.value, duration: 1.4, ease: "power3.out", onUpdate: write,
        scrollTrigger: { trigger: dd, start: "top 90%", once: true, onEnter: write },
        immediateRender: false,
      });
      obj.v = 0; write();
    });
  });

  /* 6. Projects: a ledger rule draws under each row, then its content settles */
  safe("6", () => {
    document.querySelectorAll(".proj").forEach((row) => {
      const rule = document.createElement("span");
      rule.className = "proj-rule";
      rule.setAttribute("aria-hidden", "true");
      row.appendChild(rule);
      const tl = g.timeline({ scrollTrigger: { trigger: row, start: "top 80%", once: true } });
      tl.to(rule, { scaleX: 1, duration: 1, ease: "power3.inOut" }, 0)
        .from(row.querySelectorAll(".num, .proj-main > *, .panel"), { y: 24, opacity: 0, duration: 0.7, ease: EASE, stagger: 0.06 }, 0.1)
        .to(rule, { opacity: 0, duration: 0.6 }, 1.1);
    });
  });

  /* 7. Experience: the line fills as you read down the years */
  safe("7", () => {
    const fill = document.querySelector(".roles-fill");
    if (fill) {
      g.fromTo(fill, { scaleY: 0 }, {
        scaleY: 1, ease: "none",
        scrollTrigger: { trigger: ".roles-wrap", start: "top 70%", end: "bottom 60%", scrub: 0.4 },
      });
      document.querySelectorAll(".roles li").forEach((li) => {
        ST.create({ trigger: li, start: "top 70%", end: "bottom 60%", toggleClass: { targets: li, className: "lit" } });
      });
    }
  });

  /* 8. "How I work" cards: a list that appears as a list */
  safe("8", () => {
    ST.batch(".b", {
      start: "top 85%", once: true,
      onEnter: (els) => g.from(els, { y: 40, opacity: 0, duration: 0.8, ease: EASE, stagger: 0.08 }),
    });
  });

  /* 9. Stack tags tick in row by row */
  safe("9", () => {
    document.querySelectorAll(".srow").forEach((row) => {
      g.from(row.querySelectorAll(".tags li"), {
        opacity: 0, y: 8, duration: 0.4, ease: "power2.out", stagger: 0.03,
        scrollTrigger: { trigger: row, start: "top 88%", once: true },
      });
    });
  });

  /* 10. Footer wordmark rises with the scroll */
  safe("10", () => {
    const word = document.querySelector(".foot-word");
    if (word) {
      const wc = splitChars(word);
      g.from(wc, {
        yPercent: 80, ease: "none", stagger: 0.06,
        scrollTrigger: { trigger: ".foot", start: "top 85%", end: "bottom bottom", scrub: 0.5 },
      });
    }
  });

  /* 11. Hero follows the pointer a little: you, the card and the ghost word sit at different depths */
  safe("11", () => {
    if (fine) {
      const img = portrait.querySelector("img");
      const px = g.quickTo(img, "x", { duration: 0.9, ease: "power3" }), py = g.quickTo(img, "y", { duration: 0.9, ease: "power3" });
      const cx = g.quickTo(".code-card", "x", { duration: 1.1, ease: "power3" }), cy = g.quickTo(".code-card", "y", { duration: 1.1, ease: "power3" });
      const gx = g.quickTo(".ghost", "x", { duration: 1.4, ease: "power3" });
      hero.addEventListener("pointermove", (e) => {
        const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
        px(nx * 18); py(ny * 10); cx(nx * -26); cy(ny * -18); gx(nx * -40);
      });
      hero.addEventListener("pointerleave", () => { px(0); py(0); cx(0); cy(0); gx(0); });
    }
  });

  /* 12. Company names run as a ticker; scrolling speeds it up and sets its direction */
  safe("12", () => {
    const mq = document.querySelector(".marquee");
    if (mq) {
      const list = mq.querySelector(".marks");
      const copy = list.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      mq.appendChild(copy);
      mq.classList.add("run");
      const run = g.to([list, copy], { xPercent: -100, ease: "none", duration: 26, repeat: -1 });
      run.totalTime(run.duration() * 200); // room to run backwards
      let dir = 1;
      ST.create({
        start: 0, end: "max",
        onUpdate: (self) => {
          dir = self.direction;
          const boost = Math.min(Math.abs(self.getVelocity()) / 350, 5);
          g.to(run, { timeScale: dir * (1 + boost), duration: 0.2, overwrite: true });
          g.to(run, { timeScale: dir, duration: 1, delay: 0.25 });
        },
      });
    }
  });

  /* 13. Reading progress under the top bar */
  safe("13", () => {
    g.to(".bar-progress", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
  });

  /* 14. Supporting copy settles in as it arrives, in reading order */
  let hidden = null;
  safe("14", () => {
    const settle = ".pill, .sec-note, .intro-body > p, .trusted-h, .contact-lede, .mail, .mail-actions, .cards li, .foot-cols > *, .srow h3";
    g.set(settle, { y: 26, opacity: 0 });
    hidden = settle;
    ST.batch(settle, {
      start: "top 90%", once: true,
      onEnter: (els) => g.to(els, { y: 0, opacity: 1, duration: 0.9, ease: EASE, stagger: 0.07 }),
    });
  }, () => hidden && g.set(hidden, { clearProps: "transform,opacity" }));

  // Fonts change line lengths: re-measure once they're in.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ST.refresh());
})();
