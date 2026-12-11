(() => {
  "use strict";
  const options = [...document.querySelectorAll("[data-home-service]")];
  const orderPanel = document.getElementById("homeOrderPanel");
  const urgent = document.getElementById("homeUrgentPanel");
  const checkout = document.getElementById("dat-don");
  const receipt = document.getElementById("checkoutReceipt");
  const requestForm = document.getElementById("urgentForm");
  const consultation = document.getElementById("homeConsultation");
  const title = document.getElementById("homeConsultationTitle");
  const label = document.getElementById("homeRequestLabel");
  const requestSubmit = requestForm.querySelector('[type="submit"]');
  const note = requestForm.querySelector(".form-note");
  const urgentCopy = [label.textContent, requestSubmit.textContent, note.textContent];
  function setConsultation(service = "") {
    if ((requestForm.dataset.consultation || "") !== service) {
      const status = document.getElementById("urgentStatus");
      status.textContent = "";
      status.removeAttribute("data-error");
    }
    requestForm.dataset.consultation = service;
    title.textContent = service;
    consultation.hidden = !service;
    (service ? consultation : urgent).append(requestForm);
    label.textContent = service ? "Nội dung yêu cầu *" : urgentCopy[0];
    requestSubmit.textContent = service ? "Gửi yêu cầu tư vấn →" : urgentCopy[1];
    note.textContent = service ? "Chúng tôi sẽ liên hệ để trao đổi và báo giá." : urgentCopy[2];
  }
  const notice = document.getElementById("homeOrderNotice");
  const choice = document.getElementById("homeOrderServiceChoice");
  const select = document.getElementById("homeOrderServices");
  const submit = document.getElementById("checkoutSubmit");
  const config = window.pdaServiceConfig;
  const headers = { apikey: config.key, Authorization: "Bearer " + config.key };
  const groups = {
    software: /phan mem|he thong|cong cu/,
    website: /website|landing page|thiet ke web/,
    app: /ung dung|web app|mobile app|android|ios/,
    facebook: /facebook|mang xa hoi|tiktok|instagram|mo khoa|khoi phuc|xac minh|tich xanh/,
    builder: /builder/
  };
  let current;
  let catalogue;
  let matches = [];

  function normalize(name) {
    return name.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d");
  }

  async function loadCatalogue() {
    const response = await fetch(config.url + "/rest/v1/services?select=id,name,price_label,price_amount,min_deposit&status=eq.%C4%90ang%20b%C3%A1n&order=sort_order.asc", {
      headers, signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error("Catalogue unavailable");
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error("Catalogue unavailable");
    const services = rows.filter(row => row?.id != null && typeof row.name === "string" && row.name.trim());
    let defaultDeposit = 20000;
    if (services.some(row => !Number(row.price_amount))) {
      try {
        const response = await fetch(config.url + "/rest/v1/site_config?select=value&key=eq.payment_config&limit=1", {
          headers, signal: AbortSignal.timeout(5000)
        });
        if (response.ok) defaultDeposit = (await response.json())[0]?.value?.depositAmount ?? defaultDeposit;
      } catch { /* Checkout checks the actual deposit on the server. */ }
    }
    return services.map(service => ({ ...service, defaultDeposit }));
  }

  function openPanel() {
    urgent.hidden = true;
    orderPanel.hidden = false;
  }

  function selectService(service) {
    notice.textContent = "";
    document.dispatchEvent(new CustomEvent("pda:select-service", { detail: service }));
  }

  async function choose(link) {
    if (requestSubmit.disabled) return;
    openPanel();
    if (!receipt.hidden || submit.textContent === "Thử lại yêu cầu") {
      checkout.hidden = false;
      return;
    }
    setConsultation();
    current = link;
    for (const option of options) {
      if (option === link) option.setAttribute("aria-current", "true");
      else option.removeAttribute("aria-current");
    }
    checkout.hidden = true;
    choice.hidden = true;
    notice.textContent = "Đang tải dịch vụ…";
    const group = link.dataset.homeService;
    try {
      catalogue ||= loadCatalogue().catch(error => { catalogue = undefined; throw error; });
      const services = await catalogue;
      if (current !== link || orderPanel.hidden) return;
      matches = services.filter(service => {
        const name = normalize(service.name);
        if (group === "other") return !Object.values(groups).some(pattern => pattern.test(name));
        if (group === "website" && groups.builder.test(name)) return false;
        return groups[group].test(name);
      });
      if (!matches.length) {
        notice.textContent = "";
        setConsultation(link.querySelector("span").firstChild.textContent.trim());
        return;
      }
      select.replaceChildren(...matches.map((service, index) => new Option(
        service.price_label ? service.name + " · " + service.price_label : service.name, String(index)
      )));
      choice.hidden = matches.length === 1;
      if (matches.length === 1) {
        selectService(matches[0]);
      } else {
        select.prepend(new Option("Chọn gói để đặt", ""));
        select.value = "";
        notice.textContent = "";
        select.focus({ preventScroll: true });
      }
    } catch {
      if (current === link) notice.textContent = "Chưa tải được dịch vụ. Bấm lại để thử.";
    }
  }

  for (const link of options) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      void choose(link);
    });
  }
  select.addEventListener("change", () => {
    if (select.value !== "" && matches[Number(select.value)] && receipt.hidden && submit.textContent !== "Thử lại yêu cầu") {
      selectService(matches[Number(select.value)]);
    }
  });
  document.getElementById("homeBackToUrgent").addEventListener("click", () => {
    if (requestSubmit.disabled) return;
    orderPanel.hidden = true;
    urgent.hidden = false;
    setConsultation();
    for (const link of options) link.removeAttribute("aria-current");
    urgent.querySelector("input[type=radio]:checked")?.focus();
  });
  const modal = document.getElementById("startModal");
  new MutationObserver(() => {
    if (!modal.hidden && !receipt.hidden) openPanel();
  }).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
})();
