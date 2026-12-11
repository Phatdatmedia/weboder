(() => {
  "use strict";
  const section = document.getElementById("dat-don");
  const form = document.getElementById("serviceCheckout");
  const fields = document.getElementById("checkoutFields");
  const submit = document.getElementById("checkoutSubmit");
  const retry = document.getElementById("checkoutRetry");
  const reset = document.getElementById("checkoutReset");
  const receipt = document.getElementById("checkoutReceipt");
  const status = document.getElementById("checkoutStatus");
  const guestFields = document.getElementById("checkoutGuestFields");
  const accountNotice = document.getElementById("checkoutAccountNotice");
  const guestInputs = [...guestFields.querySelectorAll("input")];
  const cardAmount = document.getElementById("checkoutAmount");
  const note = document.getElementById("checkoutPricingNote");
  const details = document.getElementById("checkoutPaymentDetails");
  const checkPayment = document.getElementById("checkoutCheckPayment");
  const printReceipt = document.getElementById("checkoutPrintReceipt");
  const receiptContact = document.getElementById("checkoutReceiptContact");
  const receiptTitle = document.getElementById("checkoutReceiptTitle");
  const lookupLink = document.getElementById("checkoutLookupLink");
  const mode = form.elements.mode;
  const deposit = form.elements.deposit;
  const full = mode.querySelector('option[value="full"]');
  const money = value => Number.isSafeInteger(Number(value)) && Number(value) >= 1000 && Number(value) <= 2_000_000_000;
  const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
  let service;
  let defaultDeposit = 20000;
  let submitted;
  let saving = false;
  let requestStarted = false;
  let client;
  let checkoutUserId;
  let staffOrder = false;
  let activeReceipt;
  let pollingTimer;
  const paymentStorageKey = "pda.service-payment.v1";

  function savePendingPayment() {
    if (activeReceipt?.method !== "payos") return;
    const { code, amount, requestId } = activeReceipt;
    try {
      sessionStorage.setItem(paymentStorageKey, JSON.stringify({ code, amount, requestId, expiresAt: Date.now() + 86400000 }));
    } catch { /* Payment checks still run in the current page. */ }
  }

  function removePendingPayment() {
    try { sessionStorage.removeItem(paymentStorageKey); } catch { /* Optional storage. */ }
  }

  function format(value) { return vnd.format(value); }

  function price() {
    const total = money(service.price_amount) ? Number(service.price_amount) : null;
    const min = total ? Math.min(total, money(service.min_deposit)
      ? Number(service.min_deposit) : Math.max(1000, Math.round(total * .2))) : defaultDeposit;
    return { total, min, amount: mode.value === "later" ? 0 : mode.value === "full" ? total : total ? Number(deposit.value) : min };
  }

  function updatePrice() {
    const { total, min, amount } = price();
    const later = mode.value === "later";
    document.getElementById("checkoutMethodLabel").hidden = later;
    form.elements.method.disabled = later;
    submit.textContent = later ? "Tạo đơn →" : "Tạo đơn và thanh toán →";
    const customDeposit = Boolean(total && mode.value === "deposit");
    document.getElementById("checkoutDepositLabel").hidden = !customDeposit;
    deposit.required = customDeposit;
    full.disabled = !total;
    deposit.min = String(min);
    deposit.max = String(total || min);
    cardAmount.textContent = later ? "Không cần thanh toán ngay" : money(amount) ? "Cần thanh toán: " + format(amount) : "Nhập mức cọc";
    note.textContent = later ? "Chúng tôi sẽ liên hệ để xác nhận đơn và trao đổi thanh toán." : total
      ? `Giá dịch vụ ${format(total)}. Mức cọc từ ${format(min)}.`
      : `Cọc ${format(min)} để tiếp nhận yêu cầu. Giá cuối cùng sẽ được báo sau khi tư vấn.`;
  }

  async function getSession() {
    const config = window.pdaServiceConfig;
    if (!config?.url || !config?.key || !window.supabase?.createClient) {
      throw new Error("Chưa tải được kết nối tài khoản. Vui lòng tải lại trang.");
    }
    client ||= window.supabase.createClient(config.url, config.key);
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return data.session;
  }

  async function canPlaceStaffOrder(session) {
    if (!session?.user?.id) return false;
    const { data, error } = await client.from("profiles")
      .select("is_admin").eq("id", session.user.id).maybeSingle();
    if (error) throw error;
    return data?.is_admin === true;
  }

  function showCustomer(session, canManage) {
    checkoutUserId = session?.user?.id || null;
    staffOrder = canManage;
    form.elements.description.required = !staffOrder;
    form.elements.description.minLength = staffOrder ? 0 : 10;
    guestFields.hidden = Boolean(checkoutUserId) && !staffOrder;
    for (const input of guestInputs) {
      input.disabled = guestFields.hidden;
      input.required = !guestFields.hidden && (input.name === "name" || (!staffOrder && input.name === "phone"));
    }
    form.elements.email.type = staffOrder ? "text" : "email";
    form.elements.phone.type = staffOrder ? "text" : "tel";
    form.elements.phone.maxLength = staffOrder ? 254 : 22;
    document.getElementById("checkoutPhoneLabel").textContent = staffOrder ? "Số điện thoại (không bắt buộc)" : "Số điện thoại";
    accountNotice.textContent = staffOrder ? "Đặt dịch vụ hộ khách." : checkoutUserId ? "Đặt bằng tài khoản của bạn." : "";
    accountNotice.hidden = !checkoutUserId;
  }

  document.addEventListener("pda:select-service", async event => {
    if (saving || submitted || activeReceipt) {
      section.scrollIntoView({ block: "start" });
      return;
    }
    service = event.detail;
    defaultDeposit = money(service.defaultDeposit) ? Number(service.defaultDeposit) : 20000;
    mode.value = "deposit";
    deposit.value = String(price().min);
    document.getElementById("checkoutService").textContent = service.name;
    status.textContent = "";
    section.hidden = false;
    updatePrice();
    section.scrollIntoView({ block: "start" });
    checkoutUserId = undefined;
    submit.disabled = true;
    fields.disabled = true;
    guestFields.hidden = true;
    accountNotice.hidden = false;
    accountNotice.textContent = "Đang kiểm tra tài khoản…";
    const selected = service;
    try {
      const session = await getSession();
      const canManage = await canPlaceStaffOrder(session);
      if (service !== selected) return;
      showCustomer(session, canManage);
      (guestFields.hidden ? form.elements.description : guestInputs[0]).focus({ preventScroll: true });
    } catch {
      if (service !== selected) return;
      accountNotice.textContent = "Chưa kiểm tra được tài khoản. Chọn lại dịch vụ để thử lại.";
    } finally {
      if (service === selected) submit.disabled = fields.disabled = checkoutUserId === undefined;
    }
  });
  mode.addEventListener("change", updatePrice);
  deposit.addEventListener("input", updatePrice);

  function clear() {
    submitted = null;
    requestStarted = false;
    fields.disabled = false;
    if (service) updatePrice();
  }

  reset.addEventListener("click", () => {
    clearTimeout(pollingTimer);
    activeReceipt = undefined;
    removePendingPayment();
    clear();
    form.reset();
    status.textContent = "";
    receipt.hidden = true;
    form.hidden = false;
    if (!service) {
      section.hidden = true;
      document.getElementById("bang-gia")?.scrollIntoView({ block: "start" });
      return;
    }
    deposit.value = String(price().min);
    updatePrice();
    (guestFields.hidden ? form.elements.description : guestInputs[0]).focus();
  });

  function showText(text) {
    const p = document.createElement("p");
    p.textContent = text;
    details.append(p);
  }

  function confirmPayment(current, order) {
    if (activeReceipt !== current || current.confirmed) return;
    const imageUrl = window.pdaReceipt.makeImage(order);
    current.confirmed = order;
    current.imageUrl = imageUrl;
    clearTimeout(pollingTimer);
    receiptTitle.textContent = "Thanh toán thành công";
    status.textContent = "Đã xác nhận thanh toán đơn " + current.code + ".";
    details.replaceChildren();
    const image = document.createElement("img");
    image.className = "checkout-receipt-image";
    image.alt = "Biên lai thanh toán đơn " + current.code + ", " + format(order.amount);
    image.src = imageUrl;
    details.append(image);
    document.getElementById("checkoutReceiptAmount").textContent = "Đã thanh toán: " + format(order.amount);
    receiptContact.hidden = false;
    retry.hidden = checkPayment.hidden = true;
    printReceipt.hidden = false;
  }

  function schedulePaymentCheck(current, delay = 6000) {
    clearTimeout(pollingTimer);
    if (activeReceipt !== current || current.confirmed) return;
    pollingTimer = setTimeout(() => {
      if (document.hidden) { schedulePaymentCheck(current); return; }
      void refreshPayment();
    }, Date.now() >= current.deadline ? Math.max(delay, 30000) : delay);
  }

  async function refreshPayment(manual = false) {
    const current = activeReceipt;
    if (!current || current.method !== "payos" || current.confirmed || current.checking) return;
    current.checking = checkPayment.disabled = true;
    clearTimeout(pollingTimer);
    try {
      const config = window.pdaServiceConfig;
      const session = await getSession();
      const headers = { "Content-Type": "application/json", apikey: config.key };
      if (session?.access_token) headers.Authorization = "Bearer " + session.access_token;
      const response = await fetch(config.url + "/functions/v1/create-service-order", {
        method: "POST", headers, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ action: "payment-status", orderCode: current.code, requestId: current.requestId })
      });
      const result = await response.json();
      if (result.code === "RECEIPT_STORAGE_UNAVAILABLE") {
        if (activeReceipt === current) status.textContent = result.error;
        return;
      }
      if (!response.ok || result.ok !== true) throw new Error("Payment status unavailable");
      if (activeReceipt !== current || current.confirmed) return;
      const order = result.receipt;
      if (order?.code === current.code && Number.isSafeInteger(order.amount) && order.amount > 0 &&
          order.amount === Number(current.amount) && Number.isFinite(Date.parse(order.confirmedAt))) {
        confirmPayment(current, order);
      } else if (manual) {
        status.textContent = "Chưa nhận được xác nhận thanh toán cho đơn " + current.code + ".";
      }
    } catch {
      if (manual && activeReceipt === current && !current.confirmed) {
        status.textContent = "Chưa kiểm tra được biên lai. Nếu bạn đã chuyển khoản, vui lòng không thanh toán lại.";
      }
    } finally {
      current.checking = false;
      if (activeReceipt === current) {
        checkPayment.disabled = false;
        schedulePaymentCheck(current);
      }
    }
  }

  checkPayment.addEventListener("click", () => void refreshPayment(true));
  printReceipt.addEventListener("click", async () => {
    const current = activeReceipt;
    if (!current?.confirmed) return;
    printReceipt.disabled = true;
    try {
      await window.pdaReceipt.savePdf(current.confirmed, current.imageUrl);
    } catch {
      if (activeReceipt === current) status.textContent = "Chưa tải được công cụ xuất PDF. Bấm thử lại.";
    } finally {
      printReceipt.disabled = false;
    }
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void refreshPayment(); });
  function showReceipt(data, requestId = submitted.requestId) {
    if (activeReceipt?.code === data.code && activeReceipt.confirmed) return;
    clearTimeout(pollingTimer);
    activeReceipt = {
      code: data.code, amount: data.amount, method: data.method,
      requestId, deadline: Date.now() + 15 * 60 * 1000
    };
    receiptTitle.textContent = "Thông tin thanh toán";
    printReceipt.hidden = receiptContact.hidden = true;
    checkPayment.disabled = false;
    checkPayment.hidden = false;
    form.hidden = true;
    receipt.hidden = false;
    section.hidden = false;
    details.replaceChildren();
    retry.hidden = !data.paymentError || data.method !== "payos";
    document.getElementById("checkoutReceiptCode").textContent = "Mã đơn: " + data.code;
    document.getElementById("checkoutReceiptAmount").textContent = "Số tiền: " + format(data.amount);
    lookupLink.href = "/tra-cuu-don/?don=" + encodeURIComponent(data.code);
    lookupLink.target = "_blank";
    lookupLink.rel = "noopener";
    checkPayment.hidden = data.method !== "payos";
    if (data.method === "payos") {
      savePendingPayment();
      schedulePaymentCheck(activeReceipt, 3000);
    }
    if (data.method === "later" && !data.paymentError) {
      receiptTitle.textContent = "Đã tiếp nhận đơn";
      document.getElementById("checkoutReceiptAmount").textContent = "Hình thức: Thanh toán sau";
      showText("Chúng tôi sẽ liên hệ để xác nhận đơn và trao đổi thanh toán.");
      return;
    }
    if (data.paymentError) { showText(data.paymentError); return; }
    if (data.method === "vietqr" && data.bank && data.qr) {
      const imageUrl = new URL(data.qr);
      if (imageUrl.origin !== "https://img.vietqr.io") throw new Error("Mã QR chưa hợp lệ.");
      showText(`${data.bank.name || "Ngân hàng"} · ${data.bank.account} · ${data.bank.owner}`);
      showText("Nội dung chuyển khoản: " + data.code);
      const image = document.createElement("img");
      image.alt = "Mã VietQR thanh toán đơn " + data.code;
      image.src = imageUrl.href;
      details.append(image);
      showText("Đơn sẽ được cập nhật sau khi khoản chuyển được đối soát.");
    } else if (data.checkoutUrl) {
      const url = new URL(data.checkoutUrl);
      if (url.origin !== "https://pay.payos.vn") throw new Error("Địa chỉ PayOS chưa hợp lệ.");
      const link = document.createElement("a");
      link.className = "btn outline";
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      if (typeof data.qrImage === "string" && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data.qrImage)) {
        showText("Mở ứng dụng ngân hàng và quét mã QR. Đơn đang chờ xác nhận thanh toán.");
        const image = document.createElement("img");
        image.alt = "Mã QR PayOS cho đơn " + data.code;
        image.src = data.qrImage;
        details.append(image);
      } else {
        showText("Chưa lấy được mã QR trên trang này. Link thanh toán của đơn vẫn có thể sử dụng.");
      }
      link.textContent = "Mở trang thanh toán PayOS";
      details.append(link);
    }
  }

  async function send() {
    if (saving || !submitted) return;
    saving = true;
    submit.disabled = retry.disabled = reset.disabled = true;
    status.textContent = "Đang xử lý yêu cầu…";
    try {
      const config = window.pdaServiceConfig;
      if (!config?.url || !config?.key) throw new Error("Chưa tải được cấu hình đặt đơn. Vui lòng tải lại trang.");
      const endpoint = config.url + "/functions/v1/create-service-order";
      if (!requestStarted) {
        // The function rejects GET with 405 when deployed. This check creates no order.
        const availability = await fetch(endpoint, { signal: AbortSignal.timeout(8000), cache: "no-store" });
        if (availability.status === 404) {
          throw new Error("Hệ thống đặt dịch vụ chưa được bật. Vui lòng liên hệ tư vấn, chưa cần thanh toán.");
        }
        if (!availability.ok && availability.status !== 405) {
          throw new Error("Hệ thống đặt dịch vụ hiện chưa sẵn sàng. Vui lòng liên hệ tư vấn.");
        }
      }
      const session = await getSession();
      if ((session?.user?.id || null) !== checkoutUserId) {
        if (requestStarted) throw new Error("Tài khoản đã đổi. Đăng nhập lại tài khoản ban đầu để tiếp tục đơn này.");
        showCustomer(session, await canPlaceStaffOrder(session));
        throw new Error("Tài khoản đã đổi. Kiểm tra lại thông tin rồi bấm đặt dịch vụ.");
      }
      const token = session?.access_token;
      const headers = { "Content-Type": "application/json", apikey: config.key };
      if (token) headers.Authorization = "Bearer " + token;
      requestStarted = true;
      const response = await fetch(endpoint, {
        method: "POST", headers, body: JSON.stringify(submitted), signal: AbortSignal.timeout(24000)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        if ([400, 403, 404, 409].includes(response.status)) clear();
        const unavailable = response.status === 404 || data.code === "NOT_FOUND";
        throw new Error(unavailable ? "Chức năng tạo đơn chưa được triển khai trên Supabase của bản này."
          : data.error || "Chưa xác nhận được kết quả. Vui lòng thử lại.");
      }
      status.textContent = "Đã tạo đơn " + data.code + ".";
      showReceipt(data);
    } catch (error) {
      const connectionError = error.name === "TimeoutError" || error instanceof TypeError;
      status.textContent = connectionError
        ? requestStarted
          ? "Chưa xác nhận được kết quả. Bấm thử lại để gửi tiếp cùng yêu cầu này."
          : "Không kết nối được hệ thống đặt đơn. Vui lòng kiểm tra kết nối hoặc liên hệ tư vấn."
        : error.message;
      if (!requestStarted) clear();
      if (submitted && !form.hidden) submit.textContent = "Thử lại yêu cầu";
    } finally {
      saving = false;
      submit.disabled = retry.disabled = reset.disabled = false;
    }
  }

  retry.addEventListener("click", send);
  // The request ID stays in this tab. Refreshing the page never creates a new order.
  try {
    const saved = JSON.parse(sessionStorage.getItem(paymentStorageKey) || "null");
    const returnedCode = new URLSearchParams(location.search).get("don");
    if (saved && saved.expiresAt > Date.now() && /^DH-\d{6}-\d{4}$/.test(saved.code) &&
        /^[0-9a-f-]{36}$/i.test(saved.requestId) && money(saved.amount) &&
        (!returnedCode || returnedCode.toUpperCase() === saved.code)) {
      showReceipt({ ...saved, method: "payos" }, saved.requestId);
      retry.hidden = true;
      showText("Đang kiểm tra giao dịch của đơn đã tạo. Nếu đã chuyển khoản, vui lòng không thanh toán lại.");
      if (returnedCode) section.scrollIntoView({ block: "start" });
      void refreshPayment();
    }
  } catch { /* A checkout can still start if storage is unavailable. */ }
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (saving || checkoutUserId === undefined) return;
    if (!submitted) {
      const data = new FormData(form);
      const { amount } = price();
      const name = String(data.get("name") || "").trim();
      const contact = String(data.get("phone") || "").trim();
      const phone = staffOrder ? contact : contact.replace(/[ ().-]/g, "");
      const description = String(data.get("description") || "").trim();
      if ((staffOrder && name.length < 2) || (!checkoutUserId && (name.length < 2 || !/^\+?\d{9,15}$/.test(phone))) || (!staffOrder && description.length < 10) || (mode.value !== "later" && !money(amount))) {
        status.textContent = staffOrder
          ? "Kiểm tra họ tên và số tiền nếu thanh toán ngay."
          : checkoutUserId
          ? "Kiểm tra số tiền và nhập mô tả ít nhất 10 ký tự."
          : "Kiểm tra họ tên, số điện thoại, số tiền và mô tả ít nhất 10 ký tự.";
        return;
      }
      submitted = {
        requestId: crypto.randomUUID(), serviceId: String(service.id), expectedAmount: amount,
        ...((!checkoutUserId || staffOrder) && { name, phone, email: String(data.get("email") || "").trim() }),
        ...(staffOrder && { onBehalf: true }),
        description,
        mode: mode.value, method: mode.value === "later" ? "later" : data.get("method")
      };
      fields.disabled = true;
    }
    void send();
  });
})();
