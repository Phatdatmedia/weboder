const urgentAdmin = (() => {
  const panel = document.getElementById("tabUrgent");
  const body = document.getElementById("urgentAdminRows");
  const notice = document.getElementById("urgentAdminNotice");
  const filter = document.getElementById("urgentAdminFilter");
  const pageSize = 25;
  let offset = 0;
  let loadVersion = 0;
  const statuses = {
    new: "Mới",
    contacted: "Đã liên hệ",
    processing: "Đang xử lý",
    resolved: "Đã xử lý",
    cancelled: "Đã hủy"
  };

  function cell(value) {
    const td = document.createElement("td");
    td.textContent = value ?? "";
    return td;
  }

  function renderRow(request) {
    const row = document.createElement("tr");
    const description = cell(request.description);
    description.style.whiteSpace = "pre-wrap";
    description.style.minWidth = "220px";
    description.style.overflowWrap = "anywhere";
    const action = cell();
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Trạng thái " + request.code);
    for (const [value, label] of Object.entries(statuses)) select.add(new Option(label, value));
    select.value = request.status;
    const save = document.createElement("button");
    save.type = "button";
    save.textContent = "Lưu";
    save.className = "btn btn-sm";
    save.disabled = true;
    select.addEventListener("change", () => { save.disabled = select.value === request.status; });
    save.addEventListener("click", async () => {
      const status = select.value;
      save.disabled = select.disabled = true;
      try {
        const { data, error } = await sb.from("urgent_requests")
          .update({ status }).eq("id", request.id).eq("status", request.status).select("id").maybeSingle();
        if (error) throw error;
        await load(data ? "Đã lưu trạng thái " + request.code + "."
          : "Trạng thái đã thay đổi hoặc bạn không còn quyền cập nhật. Danh sách đã được tải lại.");
      } catch (error) {
        notice.textContent = "Không lưu được trạng thái: " + error.message;
      } finally {
        select.disabled = false;
        save.disabled = select.value === request.status;
      }
    });
    action.append(select, document.createTextNode(" "), save);
    row.append(cell(request.code), cell(new Date(request.created_at).toLocaleString("vi-VN")),
      cell(request.service), cell(request.customer_name), cell(request.phone), description, action);
    return row;
  }

  async function load(message = "") {
    if (!currentAdmin) return;
    const version = ++loadVersion;
    body.replaceChildren();
    notice.textContent = "Đang tải yêu cầu…";
    const previous = panel.querySelector("[data-urgent-prev]");
    const next = panel.querySelector("[data-urgent-next]");
    previous.disabled = next.disabled = true;
    try {
      const permission = await sb.rpc("can_manage_urgent_requests");
      if (version !== loadVersion || !currentAdmin) return;
      if (permission.error) throw permission.error;
      if (!permission.data) {
        notice.textContent = "Tài khoản này chưa được cấp quyền xem yêu cầu Hỏa tốc.";
        return;
      }
      let query = sb.from("urgent_requests")
        .select("id,code,service,customer_name,phone,description,status,created_at")
        .order("created_at", { ascending: false }).order("id", { ascending: false });
      if (filter.value) query = query.eq("status", filter.value);
      const { data, error } = await query.range(offset, offset + pageSize);
      if (version !== loadVersion || !currentAdmin) return;
      if (error) throw error;
      if (!data.length && offset) {
        offset = Math.max(0, offset - pageSize);
        return load(message);
      }
      body.replaceChildren(...data.slice(0, pageSize).map(renderRow));
      notice.textContent = [message, data.length ? "" : "Chưa có yêu cầu trong mục này."].filter(Boolean).join(" ");
      previous.disabled = offset === 0;
      next.disabled = data.length <= pageSize;
    } catch (error) {
      if (version === loadVersion && currentAdmin) notice.textContent = "Không tải được yêu cầu Hỏa tốc: " + error.message;
    }
  }

  filter.addEventListener("change", () => { offset = 0; void load(); });
  panel.querySelector("[data-urgent-refresh]").addEventListener("click", () => { offset = 0; void load(); });
  panel.querySelector("[data-urgent-prev]").addEventListener("click", () => { offset = Math.max(0, offset - pageSize); void load(); });
  panel.querySelector("[data-urgent-next]").addEventListener("click", () => { offset += pageSize; void load(); });
  function clear() {
    ++loadVersion;
    offset = 0;
    filter.value = "";
    body.replaceChildren();
    notice.textContent = "";
  }
  return { load, clear };
})();
