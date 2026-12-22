// Top bar turns solid orange once the hero scrolls away; copy-email button.
(() => {
  const bar = document.getElementById("bar");
  const hero = document.querySelector(".hero");
  if (bar && hero && "IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => bar.classList.toggle("solid", !e.isIntersecting),
      { rootMargin: "-64px 0px 0px 0px" }).observe(hero);
  }

  const btn = document.getElementById("copy-mail");
  const note = document.getElementById("copy-note");
  if (btn && note) {
    btn.addEventListener("click", async () => {
      const addr = btn.dataset.copy;
      try {
        await navigator.clipboard.writeText(addr);
        note.textContent = "";
        btn.textContent = "Copied ✓";
        btn.classList.add("done");
        setTimeout(() => { btn.textContent = "Copy address"; btn.classList.remove("done"); }, 2200);
      } catch {
        note.textContent = addr; // clipboard blocked: show it to copy by hand
      }
      setTimeout(() => { note.textContent = ""; }, 4000);
    });
  }
})();
