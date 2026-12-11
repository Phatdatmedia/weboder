(() => {
  "use strict";

  /* Public configuration: reused from the website's Supabase client. */
  const SUPABASE_URL = 'https://npsylbxggliczhtnzzgl.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wc3lsYnhnZ2xpY3podG56emdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4OTg0NTcsImV4cCI6MjA5ODQ3NDQ1N30.sSe3zD5A2EjOnwTmGLAifzPGOn0xQwMSYTqXbAKZrig';
  window.pdaServiceConfig = { url: SUPABASE_URL, key: SUPABASE_ANON_KEY };
  const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
  let catalogue = [];
  let category = "all";
  let catalogueLoaded = false;
  const categories = new Set([...document.querySelectorAll("[data-category]")].map(button => button.dataset.category));
  function normalize(value) {
    return String(value).toLocaleLowerCase("vi").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d");
  }
  function categoryFor(service) {
    const name = normalize(service.name);
    if (/ho so|portfolio|profile/.test(name)) return "ho-so-nang-luc";
    if (/slide|thuyet trinh/.test(name)) return "slide-thuyet-trinh";
    if (/phan mem|ung dung|web app|mobile app/.test(name)) return "phan-mem-ung-dung";
    if (/thiet ke.*web|website|landing page/.test(name)) return "thiet-ke-website";
    if (/facebook|mo khoa|bi hack|khoi phuc|tich xanh|xac minh/.test(name)) return "mang-xa-hoi";
    return "other";
  }
  function renderCatalogue() {
    const list = document.getElementById("servicePrices");
    const items = catalogue.filter(item => category === "all" || categoryFor(item) === category);
    list.replaceChildren(...items.map(item => {
      const row = document.createElement("li");
      const name = document.createElement("h3"); name.textContent = item.name;
      const price = document.createElement("strong");
      price.textContent = item.price_label?.trim() || "Trao đổi báo giá";
      const actions = document.createElement("div"); actions.className = "service-price-actions";
      actions.append(price, createOrderButton(item)); row.append(name, actions);
      return row;
    }));
    list.hidden = !items.length;
    document.getElementById("categoryEmpty").hidden = !catalogueLoaded || items.length > 0;
  }
  function openSelectedService() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    if (categories.has(id)) category = id;
    else if (!id || id === "services" || id === "bang-gia") category = "all";
    document.querySelectorAll("[data-category]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.category === category)));
    document.querySelectorAll(".services-catalogue .offer").forEach(panel => { panel.hidden = panel.id !== category; });
    renderCatalogue();
  }
  document.querySelectorAll("[data-category]").forEach(button => button.addEventListener("click", () => {
    category = button.dataset.category;
    history.replaceState(null, "", category === "all" ? "#services" : "#" + category);
    openSelectedService();
  }));

  function httpsLink(value) {
    if (typeof value !== "string") return "";
    try {
      const link = new URL(value);
      return link.protocol === "https:" ? link.href : "";
    } catch { return ""; }
  }

  function normalizeServiceName(name) {
    return name.toLocaleLowerCase("vi").normalize("NFC").trim().replace(/\s+/g, " ");
  }

  async function getDefaultDeposit() {
    try {
      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/site_config?select=value&key=eq.payment_config&limit=1`,
        { headers, signal: AbortSignal.timeout(5000) }
      );
      if (!response.ok) return 20000;
      const [record] = await response.json();
      return record?.value?.depositAmount ?? 20000;
    } catch { return 20000; }
  }

  function createOrderButton(service) {
    const button = document.createElement("button");
    button.className = "btn gold";
    button.type = "button";
    button.textContent = "Đặt dịch vụ";
    button.setAttribute("aria-label", "Đặt dịch vụ " + service.name);
    button.addEventListener("click", () => {
      document.dispatchEvent(new CustomEvent("pda:select-service", { detail: service }));
    });
    return button;
  }

  async function loadServicePrices() {
    const status = document.getElementById("servicePriceStatus");
    try {
      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/services?select=id,name,price_label,price_amount,min_deposit&status=eq.%C4%90ang%20b%C3%A1n&order=sort_order.asc`,
        { headers, signal: AbortSignal.timeout(8000) }
      );
      if (!response.ok) throw new Error("Catalogue unavailable");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Invalid catalogue");
      catalogue = data.filter(item => item.id != null && typeof item.name === "string" && item.name.trim());
      const defaultDeposit = catalogue.some(item => !Number(item.price_amount)) ? await getDefaultDeposit() : 20000;
      for (const item of catalogue) item.defaultDeposit = defaultDeposit;
      catalogueLoaded = true;
      status.textContent = catalogue.length ? "" : "Chưa có dịch vụ đang mở bán.";
      renderCatalogue();
    } catch {
      status.textContent = "Chưa tải được giá. Bạn có thể liên hệ để được tư vấn.";
    }
  }

  async function loadContactLinks() {
    try {
      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/site_config?select=value&key=eq.contact_info&limit=1`,
        { headers, signal: AbortSignal.timeout(8000) }
      );
      if (!response.ok) return;
      const [record] = await response.json();
      const contact = record?.value;
      if (!contact || typeof contact !== "object") return;

      const phone = typeof contact.phone === "string" ? contact.phone.replace(/[^\d+]/g, "") : "";
      const email = typeof contact.email === "string" ? contact.email.trim() : "";
      const zalo = typeof contact.zalo === "string" ? contact.zalo.trim() : "";
      const links = [
        ["Zalo", /^\d{9,13}$/.test(zalo) ? `https://zalo.me/${zalo}` : httpsLink(zalo)],
        ["Gọi điện", /^\+?\d{9,15}$/.test(phone) ? `tel:${phone}` : ""],
        ["Email", /^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(email) ? `mailto:${email}` : ""],
        ["Facebook", httpsLink(contact.facebook)]
      ].filter(([, url]) => url);
      if (!links.length) return;
      document.getElementById("serviceContactLinks").replaceChildren(...links.map(([title, url]) => {
        const link = document.createElement("a");
        link.className = "btn gold";
        link.textContent = title;
        link.href = url;
        return link;
      }));
    } catch {
      // The link to Home remains available while contact settings are unavailable.
    }
  }

  // Keep old payment-return and shared lookup URLs compatible.
  if (location.hash === "#lookup") {
    const code = new URLSearchParams(location.search).get("don");
    let pending;
    try { pending = JSON.parse(sessionStorage.getItem("pda.service-payment.v1")); } catch {}
    if (code && pending?.code === code.toUpperCase() && pending.expiresAt > Date.now()) {
      history.replaceState(null, "", location.pathname + location.search + "#dat-don");
    } else {
      location.replace("/tra-cuu-don/" + location.search);
      return;
    }
  }

  openSelectedService();
  window.addEventListener("hashchange", openSelectedService);
  void loadServicePrices();
  void loadContactLinks();
})();
