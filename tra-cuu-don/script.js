(() => {
  "use strict";
  const SUPABASE_URL = 'https://npsylbxggliczhtnzzgl.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wc3lsYnhnZ2xpY3podG56emdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4OTg0NTcsImV4cCI6MjA5ODQ3NDQ1N30.sSe3zD5A2EjOnwTmGLAifzPGOn0xQwMSYTqXbAKZrig';
  const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
  async function lookupOrder(code) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/lookup_order`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ p_code: code }),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error("Lookup request failed");
    const rows = await response.json();
    return Array.isArray(rows) ? rows.find(row => row?.order_code === code) : undefined;
  }
  const form = document.getElementById("serviceLookup");
  const status = document.getElementById("serviceLookupStatus");
  const submit = form.querySelector("button[type=submit]");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const code = form.elements.code.value.trim().toUpperCase();
    if (!code) {
      status.textContent = "Vui lòng nhập mã đơn.";
      return;
    }
    status.textContent = "Đang tra cứu…";
    submit.disabled = true;
    try {
      const order = await lookupOrder(code);
      if (form.elements.code.value.trim().toUpperCase() !== code) {
        status.textContent = "";
        return;
      }
      status.textContent = order
        ? [order.order_code || code, order.service_type, order.status].filter(Boolean).join(" · ")
        : "Không tìm thấy đơn theo mã này.";
    } catch {
      status.textContent = form.elements.code.value.trim().toUpperCase() === code
        ? "Chưa tra cứu được. Vui lòng thử lại sau." : "";
    } finally {
      submit.disabled = false;
    }
  });

  const incomingOrder = new URLSearchParams(location.search).get("don");
  if (/^DH-\d{6}-\d{4}$/i.test(incomingOrder || "")) {
    form.elements.code.value = incomingOrder;
    form.requestSubmit();
  }

})();
