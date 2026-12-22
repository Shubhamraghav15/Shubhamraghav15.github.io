// Copy the email address, with a fallback for browsers that block the clipboard.
(() => {
  const btn = document.getElementById("copy-mail");
  const note = document.getElementById("copy-note");
  if (!btn) return;
  let timer;
  btn.addEventListener("click", async () => {
    const text = btn.dataset.copy;
    try {
      await navigator.clipboard.writeText(text);
      note.textContent = "Copied to clipboard";
    } catch {
      note.textContent = text;   // shown so it can be selected by hand
    }
    clearTimeout(timer);
    timer = setTimeout(() => (note.textContent = ""), 2600);
  });
})();
