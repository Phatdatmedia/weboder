(() => {
  "use strict";
  const modal = document.getElementById("startModal");
  const close = document.getElementById("closeStart");
  const menu = document.getElementById("mobileMenu");
  const nav = document.getElementById("navLinks");
  const form = document.getElementById("urgentForm");
  const submit = form.querySelector('[type="submit"]');
  const status = document.getElementById("urgentStatus");
  let opener;
  const SUPABASE_URL='https://npsylbxggliczhtnzzgl.supabase.co';
const SUPABASE_ANON_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wc3lsYnhnZ2xpY3podG56emdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4OTg0NTcsImV4cCI6MjA5ODQ3NDQ1N30.sSe3zD5A2EjOnwTmGLAifzPGOn0xQwMSYTqXbAKZrig';

  window.pdaServiceConfig = { url: SUPABASE_URL, key: SUPABASE_ANON_KEY };

  // Keep the payload compatible with the existing Admin traffic dashboard.
  async function trackPageView() {
    if (!/^https?:$/.test(location.protocol)) return;
    const headers = { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY };
    try {
      const config = await fetch(SUPABASE_URL + "/rest/v1/site_config?select=value&key=eq.maintenance_mode&limit=1", {
        headers, signal: AbortSignal.timeout(3000)
      });
      if (config.ok && (await config.json())[0]?.value?.enabled) return;
    } catch {
      // Match the legacy Home behavior when maintenance settings are unreachable.
    }

    const ua = navigator.userAgent;
    const device = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))
      ? "Tablet" : /Mobi|Android|iPhone/i.test(ua) ? "Mobile" : "Desktop";
    const browserTypes = [
      [/Edg(?:A|iOS)?\//, "Edge"], [/OPR\/|Opera/, "Opera"], [/CriOS\//, "Chrome (iOS)"],
      [/Chrome\//, "Chrome"], [/FxiOS\//, "Firefox (iOS)"], [/Firefox\//, "Firefox"], [/Safari\//, "Safari"]
    ];
    const browser = browserTypes.find(([pattern]) => pattern.test(ua))?.[1] || "Khác";
    let referrer = "Trực tiếp";
    if (document.referrer) {
      try {
        const host = new URL(document.referrer).hostname;
        referrer = host === location.hostname ? "Nội bộ" : host || "Khác";
      } catch { referrer = "Khác"; }
    }
    try {
      const response = await fetch(SUPABASE_URL + "/rest/v1/page_views", {
        method: "POST", headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ page: "index", device, browser, referrer }),
        keepalive: true
      });
      if (!response.ok) console.warn("Không ghi được lượt truy cập:", response.status);
    } catch {
      console.warn("Không kết nối được hệ thống thống kê.");
    }
  }
  void trackPageView();

  function initAccountNavigation() {
    const link = document.getElementById("homeAccountLink");
    if (!link || !window.supabase?.createClient) return;
    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    let revision = 0;
    let activeUser = null;

    function render(name, authenticated) {
      link.textContent = name;
      link.title = authenticated ? "Mở tài khoản của " + name : "Đăng nhập";
      link.setAttribute("aria-label", link.title);
      link.classList.toggle("is-authenticated", authenticated);
      const mobileLink = document.getElementById("homeMobileAccountLink");
      if (mobileLink) {
        mobileLink.textContent = name;
        mobileLink.setAttribute("aria-label", link.title);
      }
    }

    async function syncUser(user) {
      const version = ++revision;
      activeUser = user?.id || null;
      if (!activeUser) {
        render("Đăng nhập", false);
        window.pdaChristmasWelcome?.setMember(null);
        return;
      }
      const fallback = user.user_metadata?.full_name?.trim() ||
        user.email?.split("@")[0] || "Tài khoản";
      render(fallback, true);
      try {
        const { data, error } = await client.from("profiles")
          .select("full_name, account_tier, is_priority").eq("id", user.id).maybeSingle();
        if (version !== revision || error) return;
        const name = data?.full_name?.trim() || fallback;
        render(name, true);
        const tier = data?.account_tier ?? (data?.is_priority ? "priority" : "standard");
        window.pdaChristmasWelcome?.setMember({ id: user.id, name, tier });
      } catch {
        // The session's name remains visible if the profile is unavailable.
      }
    }

    client.auth.onAuthStateChange((_event, session) => {
      // Run profile queries outside the Auth callback's session lock.
      const version = ++revision;
      window.setTimeout(() => {
        if (version === revision) void syncUser(session?.user);
      }, 0);
    });

    async function refresh() {
      const version = revision;
      try {
        const { data, error } = await client.auth.getSession();
        if (version !== revision || error) return;
        await syncUser(data?.session?.user);
      } catch {
        if (!activeUser) render("Đăng nhập", false);
      }
    }

    window.addEventListener("pageshow", () => { void refresh(); });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void refresh();
    });
    void refresh();
  }

  if (window.supabase?.createClient) {
    initAccountNavigation();
  } else {
    const authScript = document.createElement("script");
    authScript.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js";
    authScript.async = true;
    authScript.addEventListener("load", initAccountNavigation, { once: true });
    document.head.append(authScript);
  }

  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    opener?.focus();
  }
  for (const trigger of document.querySelectorAll("[data-open-start]")) {
    trigger.addEventListener("click", () => {
      opener = trigger;
      nav.classList.remove("open");
      menu.setAttribute("aria-expanded", "false");
      modal.hidden = false;
      document.body.classList.add("modal-open");
      close.focus();
    });
  }
  close.addEventListener("click", closeModal);
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  document.addEventListener("keydown", event => {
    if (modal.hidden) return;
    if (event.key === "Escape") closeModal();
    if (event.key !== "Tab") return;
    const focusable = [...modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled])')]
      .filter(element => element.getClientRects().length && element.tabIndex >= 0);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  menu.setAttribute("aria-controls", nav.id);
  menu.setAttribute("aria-expanded", "false");
  menu.addEventListener("click", () => menu.setAttribute("aria-expanded", String(nav.classList.toggle("open"))));

  form.addEventListener("input", event => event.target.setCustomValidity?.(""));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    status.textContent = "";
    status.removeAttribute("data-error");
    const name = form.elements.namedItem("name");
    const phone = form.elements.phone;
    const description = form.elements.description;
    name.setCustomValidity(name.value.trim().length < 2 ? "Nhập họ tên ít nhất 2 ký tự." : "");
    phone.setCustomValidity(/^[+0-9().\s-]{9,16}$/.test(phone.value.trim()) &&
      phone.value.replace(/\D/g, "").length >= 9 ? "" : "Nhập số điện thoại có ít nhất 9 chữ số.");
    description.setCustomValidity(description.value.trim().length < 10 ? "Mô tả yêu cầu ít nhất 10 ký tự." : "");
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const consultation = form.dataset.consultation;
    const details = consultation ? "Tư vấn " + consultation + ": " + description.value.trim() : description.value.trim();
    if (details.length > 1000) {
      description.setCustomValidity("Vui lòng rút gọn nội dung yêu cầu.");
      description.reportValidity();
      return;
    }
    const payload = {
      service: consultation ? "Dịch vụ khác" : data.get("urgentType"),
      customer_name: name.value.trim(),
      phone: phone.value.trim(),
      description: details,
      website: data.get("website")
    };
    submit.disabled = true;
    status.textContent = "Đang gửi yêu cầu…";
    try {
      if (location.protocol === "file:") throw new Error("Vui lòng mở trang qua máy chủ HTTP. Khi thử trên máy, dùng http://localhost:3000.");
      const response = await fetch(SUPABASE_URL + "/functions/v1/submit-urgent-request", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000)
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || result?.message || "Máy chủ chưa tiếp nhận yêu cầu.");
      if (result?.ok !== true || !/^HT-[0-9A-F]{10}$/.test(result.code)) {
        throw new Error("Chưa nhận được mã yêu cầu. Vui lòng liên hệ hỗ trợ để kiểm tra.");
      }
      status.textContent = "Đã tiếp nhận yêu cầu " + result.code + ". Chúng tôi sẽ liên hệ theo số điện thoại đã cung cấp.";
      form.reset();
    } catch (error) {
      status.dataset.error = "true";
      status.textContent = error.name === "TimeoutError"
        ? "Chưa xác nhận được kết quả vì kết nối quá thời gian. Vui lòng liên hệ hỗ trợ trước khi gửi lại."
        : error instanceof TypeError
          ? "Không kết nối được hệ thống. Nếu đang thử trên máy, hãy mở http://localhost:3000."
          : error.message;
    } finally {
      submit.disabled = false;
    }
  });
})();
