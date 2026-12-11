(() => {
  "use strict";
  const endpoint = "https://npsylbxggliczhtnzzgl.supabase.co" + "/rest/v1/site_config?select=value&key=eq.announce_popup&limit=1";
  const apiKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wc3lsYnhnZ2xpY3podG56emdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4OTg0NTcsImV4cCI6MjA5ODQ3NDQ1N30.sSe3zD5A2EjOnwTmGLAifzPGOn0xQwMSYTqXbAKZrig";
  const snooze = 24 * 60 * 60 * 1000;
  function safeUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try { const url = new URL(value, location.origin); return ["https:", "http:"].includes(url.protocol) ? url.href : ""; }
    catch { return ""; }
  }
  function hidden(key) {
    try { const state = JSON.parse(localStorage.getItem(key)); return Number(state?.hideUntil) > Date.now(); }
    catch { return false; }
  }
  async function init() {
    let cfg;
    try {
      const response = await fetch(endpoint, { headers: { apikey: apiKey }, signal: AbortSignal.timeout(8000) });
      if (!response.ok) return;
      const rows = await response.json();
      cfg = Array.isArray(rows) ? rows[0]?.value : null;
    } catch { return; }
    if (!cfg || cfg.enabled === false || typeof cfg.title !== "string" || !cfg.title.trim()) return;
    const key = typeof cfg.storageKey === "string" && cfg.storageKey ? cfg.storageKey : "announce_hide_v1";
    if (hidden(key)) return;
    if (!document.body) { document.addEventListener("DOMContentLoaded", () => render(cfg, key), { once: true }); }
    else render(cfg, key);
  }
  function render(cfg, key) {
    const popup = document.createElement("dialog");
    popup.id = "announceOverlay";
    popup.className = "home-announcement";
    popup.setAttribute("aria-labelledby", "announceTitle");
    if (cfg.desc) popup.setAttribute("aria-describedby", "announceDescription");
    const box = document.createElement("div");
    box.id = "announceContent";
    const close = document.createElement("button");
    close.type = "button"; close.className = "ha-close"; close.textContent = "×";
    close.setAttribute("aria-label", "Đóng thông báo");
    box.append(close);
    const imageUrl = safeUrl(cfg.image);
    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl; image.alt = ""; image.className = "ha-image";
      image.addEventListener("error", () => image.remove(), { once: true });
      box.append(image);
    }
    const body = document.createElement("div"); body.className = "ha-body";
    if (cfg.tag) { const tag = document.createElement("p"); tag.className = "ha-tag"; tag.textContent = String(cfg.tag); body.append(tag); }
    const title = document.createElement("h2"); title.id = "announceTitle"; title.textContent = cfg.title; body.append(title);
    if (cfg.desc) { const desc = document.createElement("p"); desc.id = "announceDescription"; desc.className = "ha-description"; desc.textContent = String(cfg.desc); body.append(desc); }
    const footer = document.createElement("div"); footer.className = "ha-footer";
    const skip = document.createElement("button"); skip.type = "button"; skip.className = "ha-skip"; skip.textContent = "Bỏ qua";
    const link = safeUrl(cfg.btnUrl);
    const action = document.createElement(link ? "a" : "button");
    if (link) action.href = link; else action.type = "button";
    action.className = "ha-action"; action.textContent = String(cfg.btnText || "Xem ngay");
    footer.append(skip, action); box.append(body, footer); popup.append(box); document.body.append(popup);
    let previousOverflow;
    function dismiss(remember) {
      if (remember) { try { localStorage.setItem(key, JSON.stringify({ hideUntil: Date.now() + snooze })); } catch { /* Optional local preference. */ } }
      popup.close();
    }
    close.addEventListener("click", () => dismiss(true));
    skip.addEventListener("click", () => dismiss(true));
    action.addEventListener("click", () => dismiss(true));
    popup.addEventListener("cancel", event => { event.preventDefault(); dismiss(true); });
    popup.addEventListener("click", event => {
      if (event.target !== popup) return;
      const rect = popup.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dismiss(false);
    });
    popup.addEventListener("close", () => { document.body.style.overflow = previousOverflow ?? ""; });
    function open() {
      if (hidden(key)) return;
      if (document.querySelector("dialog[open]") || document.getElementById("startModal")?.hidden === false) { setTimeout(open, 300); return; }
      previousOverflow = document.body.style.overflow;
      popup.showModal(); document.body.style.overflow = "hidden"; close.focus();
    }
    const delay = Number(cfg.delay);
    setTimeout(open, Number.isFinite(delay) && delay >= 0 ? Math.min(delay, 60000) : 900);
  }
  void init();
})();
