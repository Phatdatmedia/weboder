(() => {
  "use strict";
  const period = 3 * 60 * 60 * 1000;
  const baseKey = "pda.christmas.welcome.2026.";
  const memory = new Map();
  const music = new Audio("/assets/audio/we-wish-you-a-merry-christmas-15s.wav");
  music.preload = "none";
  music.volume = 0.45;
  let member;
  let pending = false;
  let timer;
  let dismiss;

  function last(key) {
    try { return Number(localStorage.getItem(key)) || memory.get(key) || 0; }
    catch { return memory.get(key) || 0; }
  }

  function mark(key) {
    const now = Date.now();
    memory.set(key, now);
    try { localStorage.setItem(key, String(now)); } catch { /* Use in-page state. */ }
  }

  function showWelcome() {
    let overlay = document.getElementById("vipWelcomeOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "vipWelcomeOverlay";
      overlay.className = "vip-welcome-overlay";
      overlay.innerHTML = '<div class="vip-welcome-inner"><div id="vipWelcomeCrest" class="vip-welcome-crest"></div><div id="vipWelcomeTag" class="vip-welcome-tag"></div><div id="vipWelcomeName" class="vip-welcome-name"></div><div class="vip-welcome-line"></div><div id="vipWelcomeSub" class="vip-welcome-sub"></div></div>';
      document.body.append(overlay);
    }
    const isPrivate = member.tier === "private";
    overlay.classList.toggle("private-welcome", isPrivate);
    document.getElementById("vipWelcomeCrest").textContent = isPrivate ? "\u25c6" : "\u2726";
    document.getElementById("vipWelcomeTag").textContent = isPrivate ? "H\u1ed9i vi\u00ean Private" : "Kh\u00e1ch h\u00e0ng Priority";
    document.getElementById("vipWelcomeName").textContent = "Ch\u00e0o m\u1eebng tr\u1edf l\u1ea1i, " + member.name;
    document.getElementById("vipWelcomeSub").textContent = isPrivate
      ? "\u0110\u1eb7c quy\u1ec1n Private v\u00e0 tr\u1ea3i nghi\u1ec7m ch\u0103m s\u00f3c ri\u00eang c\u1ee7a b\u1ea1n \u0111\u00e3 s\u1eb5n s\u00e0ng."
      : "C\u1ea3m \u01a1n b\u1ea1n \u0111\u00e3 \u0111\u1ed3ng h\u00e0nh. \u0110\u1eb7c quy\u1ec1n Priority c\u1ee7a b\u1ea1n \u0111\u00e3 s\u1eb5n s\u00e0ng.";
    overlay.setAttribute("aria-hidden", "false");
    overlay.classList.add("show");
    clearTimeout(dismiss);
    dismiss = setTimeout(() => {
      overlay.classList.remove("show");
      overlay.setAttribute("aria-hidden", "true");
    }, 2600);
  }

  function currentKey() {
    return member && ["priority", "private"].includes(member.tier)
      ? baseKey + member.id + "." + member.tier
      : baseKey + "standard";
  }

  async function run() {
    clearTimeout(timer);
    timer = undefined;
    if (document.hidden || pending) return;
    const key = currentKey();
    const remaining = last(key) + period - Date.now();
    if (remaining > 0) {
      timer = setTimeout(run, remaining);
      return;
    }
    if (key !== baseKey + "standard" && Date.now() - last(key + ".visual") >= period) {
      mark(key + ".visual");
      showWelcome();
    }
    pending = true;
    let played = false;
    try {
      if (music.paused || music.ended) {
        music.currentTime = 0;
        await music.play();
      }
      mark(key);
      played = true;
    } catch { /* Retry on a trusted interaction if autoplay is blocked. */ }
    finally { pending = false; }
    if (played || key !== currentKey()) void run();
  }

  window.pdaChristmasWelcome = {
    setMember(value) {
      member = value;
      void run();
    }
  };
  timer = setTimeout(run, 2000);
  for (const type of ["click", "pointerup", "touchend", "keydown"]) {
    document.addEventListener(type, event => {
      if (event.isTrusted && (member !== undefined || !timer)) void run();
    }, { capture: true, passive: true });
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void run(); });
  window.addEventListener("storage", event => { if (event.key?.startsWith(baseKey)) void run(); });
  window.addEventListener("pagehide", () => { clearTimeout(timer); music.pause(); });
  window.addEventListener("pageshow", event => { if (event.persisted) void run(); });
})();

