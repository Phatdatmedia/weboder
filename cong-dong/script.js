(() => {
  "use strict";
  const sb = window.supabase?.createClient("https://npsylbxggliczhtnzzgl.supabase.co", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wc3lsYnhnZ2xpY3podG56emdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4OTg0NTcsImV4cCI6MjA5ODQ3NDQ1N30.sSe3zD5A2EjOnwTmGLAifzPGOn0xQwMSYTqXbAKZrig");
  const get = id => document.getElementById(id);
  const postForm = get("communityPost");
  const status = get("communityStatus");
  const feed = get("communityFeed");
  const more = get("communityMore");
  const member = new URLSearchParams(location.search).get("thanh-vien");
  const validMember = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  let user, canModerate, offset = 0;
  let view = "approved";
  let topic = "";
  const topicButtons = [...document.querySelectorAll("[data-topic]")];
  let generation = 0;
  const pageSize = 15;

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  function initials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  }

  const appearances = new Map();
  async function loadAppearances(ids) {
    const members = [...new Set(ids)].filter(id => validMember.test(id));
    if (!members.length) return;
    try {
      const { data, error } = await sb.rpc("community_member_appearance", { p_members: members });
      if (!error) for (const row of data || []) appearances.set(row.member_id, row);
    } catch { /* Initials remain visible while avatar metadata is unavailable. */ }
  }

  function avatarPath(id) { return id + "/avatar"; }

  function paintAvatar(node, id, name) {
    node.textContent = initials(name);
    const appearance = appearances.get(id);
    let url;
    if (appearance?.verified) url = "/favicon.svg";
    else if (appearance?.avatar_version) {
      const { data } = sb.storage.from("community-avatars").getPublicUrl(avatarPath(id));
      url = data.publicUrl + "?v=" + encodeURIComponent(appearance.avatar_version);
    }
    if (!url) return;
    const image = element("img");
    image.alt = "";
    image.src = url;
    image.addEventListener("error", () => { node.textContent = initials(name); }, { once: true });
    node.replaceChildren(image);
  }

  function verifiedBadge() {
    const badge = element("span", "✓");
    badge.className = "community-verified";
    badge.title = "Quản trị viên đã xác minh";
    badge.setAttribute("role", "img");
    badge.setAttribute("aria-label", badge.title);
    return badge;
  }

  function memberLink(id, name, avatar = false) {
    const link = element("a", avatar ? initials(name) : name);
    link.href = "/cong-dong/?thanh-vien=" + encodeURIComponent(id);
    if (avatar) {
      link.className = "community-avatar";
      paintAvatar(link, id, name);
      link.setAttribute("aria-label", "Xem hồ sơ " + name);
    }
    return link;
  }

  async function load(reset = true) {
    const run = ++generation;
    if (reset) { offset = 0; feed.replaceChildren(); }
    more.hidden = true;
    status.textContent = "Đang tải bài viết…";
    if (view === "reports") { await loadReports(run); return; }
    const query = sb.from("community_posts")
      .select("id,author_id,author_name,body,status,has_image,created_at,community_comments(count)")
      .eq("status", view).order("created_at", { ascending: false }).order("id")
      .range(offset, offset + pageSize - 1);
    if (member) query.eq("author_id", member);
    const { data, error } = await (topic && view === "approved" ? query.ilike("body", "%" + topic + "%") : query);
    if (run !== generation) return;
    if (error) { status.textContent = "Chưa tải được bài viết. Vui lòng tải lại trang."; return; }
    status.textContent = !data.length && !offset ? (topic && view === "approved" ? "Chưa có bài viết về chủ đề này." : "Chưa có bài viết.") : "";
    await loadAppearances(data.map(post => post.author_id));
    if (run !== generation) return;
    feed.append(...data.map((post, index) => renderPost(post, offset === 0 && index === 0)));
    offset += data.length;
    more.hidden = data.length < pageSize;
  }

  function renderPost(post, first) {
    const card = element("article");
    card.className = "community-card";
    const heading = element("header");
    heading.className = "community-byline";
    const avatar = memberLink(post.author_id, post.author_name, true);
    const author = element("div");
    const authorTitle = element("h2");
    authorTitle.append(memberLink(post.author_id, post.author_name));
    if (appearances.get(post.author_id)?.verified) authorTitle.append(verifiedBadge());
    author.append(authorTitle);
    if (post.created_at) {
      const time = element("time", new Date(post.created_at).toLocaleString("vi-VN"));
      time.dateTime = post.created_at;
      author.append(time);
    }
    heading.append(avatar, author);
    const actions = postActions(post);
    if (actions) heading.append(actions);
    const [firstLine, ...remaining] = post.body.split("\n");
    const description = remaining.join("\n").trim();
    card.append(heading);
    if (description && firstLine.length <= 100) {
      const title = element("h3", firstLine);
      title.className = "community-post-title";
      card.append(title, element("p", description));
    } else card.append(element("p", post.body));
    if (post.has_image) {
      const image = element("img");
      image.alt = "Ảnh đính kèm bài viết";
      image.loading = "lazy";
      const path = post.author_id + "/" + post.id;
      void sb.storage.from("community-images").createSignedUrl(path, 600).then(({ data }) => {
        if (data?.signedUrl) { image.src = data.signedUrl; card.querySelector("p").after(image); }
      });
    }
    if (post.status === "pending" && canModerate) {
      const controls = element("div");
      const feedback = element("p");
      feedback.setAttribute("role", "status");
      for (const [next, label] of [["approved","Duyệt bài"],["rejected","Từ chối"]]) {
        const button = element("button", label);
        button.className = "btn outline";
        button.onclick = async () => {
          for (const control of controls.children) control.disabled = true;
          const { data, error } = await sb.from("community_posts").update({ status: next })
            .eq("id", post.id).eq("status", "pending").select("id").maybeSingle();
          if (error) {
            feedback.textContent = "Chưa lưu được quyết định. Vui lòng thử lại.";
            for (const control of controls.children) control.disabled = false;
            return;
          }
          if (!data) feedback.textContent = "Bài này đã được xử lý.";
          await load();
        };
        controls.append(button);
      }
      card.append(controls, feedback);
    }
    if (post.status === "approved") card.append(comments(post.id, post.community_comments?.[0]?.count || 0, first));
    return card;
  }

  const dialog = get("communityActionDialog");
  const actionForm = get("communityActionForm");
  const actionInput = actionForm.elements.body;
  const actionButton = get("communityDialogSubmit");
  const actionNotice = get("communityActionStatus");
  let activeAction;
  get("communityDialogCancel").onclick = () => dialog.close();
  dialog.addEventListener("cancel", event => { if (actionButton.disabled) event.preventDefault(); });
  actionForm.onsubmit = async event => {
    event.preventDefault();
    const { post, edit } = activeAction;
    const body = actionInput.value.trim();
    const feedback = get("communityDialogStatus");
    if (!body || actionButton.disabled) return;
    actionButton.disabled = get("communityDialogCancel").disabled = true;
    feedback.textContent = "";
    try {
      const result = edit
        ? await sb.rpc("community_edit_post", { p_post: post.id, p_body: body })
        : await sb.from("community_reports").insert({ post_id: post.id, reason: body });
      if (!edit && result.error?.code === "23505") {
        feedback.textContent = "Bạn đã báo cáo bài này.";
        return;
      }
      if (result.error || (edit && result.data !== true)) throw new Error("Action failed");
      dialog.close();
      if (edit) await refreshPosts();
      actionNotice.textContent = edit ? "Đã gửi bài đã sửa để duyệt lại." : "Đã gửi báo cáo cho Admin.";
    } catch {
      feedback.textContent = "Chưa thực hiện được. Vui lòng thử lại.";
    } finally { actionButton.disabled = get("communityDialogCancel").disabled = false; }
  };

  function openAction(post, edit) {
    activeAction = { post, edit };
    get("communityDialogTitle").textContent = edit ? "Chỉnh sửa bài viết" : "Báo cáo bài viết";
    get("communityDialogLabel").textContent = edit ? "Nội dung bài viết" : "Lý do báo cáo";
    get("communityDialogStatus").textContent = "";
    actionInput.maxLength = edit ? 3000 : 500;
    actionInput.value = edit ? post.body : "";
    actionButton.textContent = edit ? "Gửi duyệt lại" : "Gửi báo cáo";
    dialog.showModal();
  }

  async function refreshPosts() {
    await load();
    if (user && !get("communityOwn").hidden) await loadOwn();
  }

  function postActions(post) {
    const owner = user?.id === post.author_id;
    if (post.status === "removed" || !user || (!owner && !canModerate && post.status !== "approved")) return;
    const menu = element("details");
    menu.className = "community-post-actions";
    const toggle = element("summary", "⋯");
    toggle.setAttribute("aria-label", "Tùy chọn bài viết");
    const options = element("div");
    function add(label, handler) {
      const button = element("button", label);
      button.type = "button";
      button.onclick = () => { menu.open = false; void handler(); };
      options.append(button);
    }
    if (owner) add("Chỉnh sửa bài", () => openAction(post, true));
    if (!owner && post.status === "approved") add("Báo cáo bài", () => openAction(post, false));
    if (owner || canModerate) add("Xóa bài", async () => {
      if (!confirm("Xóa bài viết này khỏi Cộng đồng?")) return;
      actionNotice.textContent = "Đang xóa bài…";
      try {
        const { data, error } = await sb.rpc("community_remove_post", { p_post: post.id });
        if (error || data !== true) throw new Error("Remove failed");
        await refreshPosts();
        actionNotice.textContent = "Đã xóa bài khỏi Cộng đồng.";
      } catch { actionNotice.textContent = "Chưa xóa được bài. Vui lòng thử lại."; }
    });
    menu.append(toggle, options);
    return menu;
  }

  async function loadReports(run) {
    const { data, error } = await sb.from("community_reports")
      .select("id,reason,community_posts(id,author_id,author_name,body,status,has_image,created_at)")
      .is("resolved_at", null).order("created_at", { ascending: false }).order("id")
      .range(offset, offset + pageSize - 1);
    if (run !== generation) return;
    if (error) { status.textContent = "Chưa tải được báo cáo."; return; }
    status.textContent = !data.length && !offset ? "Không có báo cáo đang chờ." : "";
    await loadAppearances(data.map(report => report.community_posts?.author_id));
    if (run !== generation) return;
    for (const report of data) {
      if (!report.community_posts) continue;
      const panel = renderPost(report.community_posts, false);
      const note = element("p", "Lý do báo cáo: " + report.reason);
      const button = element("button", "Đánh dấu đã xử lý");
      button.className = "btn outline";
      button.onclick = async () => {
        button.disabled = true;
        const { data, error } = await sb.rpc("community_resolve_report", { p_report: report.id });
        if (error || data !== true) {
          button.disabled = false;
          actionNotice.textContent = "Chưa cập nhật được báo cáo. Vui lòng thử lại.";
          return;
        }
        await load();
        actionNotice.textContent = "Đã xử lý báo cáo.";
      };
      panel.append(note, button);
      feed.append(panel);
    }
    offset += data.length;
    more.hidden = data.length < pageSize;
  }

  function comments(postId, count, first) {
    const section = element("details");
    const list = element("div");
    const feedback = element("p");
    feedback.setAttribute("role", "status");
    const next = element("button", "Xem thêm bình luận");
    next.className = "btn outline";
    next.hidden = true;
    let start = 0;
    async function fetchComments(reset = true) {
      if (reset) { start = 0; list.replaceChildren(); }
      next.disabled = true;
      const { data, error } = await sb.from("community_comments").select("author_id,author_name,body")
        .eq("post_id", postId).order("created_at").order("id").range(start, start + pageSize - 1);
      next.disabled = false;
      if (error) { feedback.textContent = "Chưa tải được bình luận."; return; }
      feedback.textContent = start || data.length ? "" : "Chưa có bình luận.";
      await loadAppearances(data.map(row => row.author_id));
      for (const row of data) {
        const item = element("p");
        const author = element("strong");
        author.append(memberLink(row.author_id, row.author_name));
        if (appearances.get(row.author_id)?.verified) author.append(verifiedBadge());
        item.append(author, document.createTextNode(" · " + row.body));
        list.append(item);
      }
      start += data.length;
      next.hidden = data.length < pageSize;
    }
    next.onclick = () => fetchComments(false);
    section.addEventListener("toggle", () => { if (section.open) void fetchComments(); });
    const summary = element("summary", count ? "Bình luận · " + count : "Bình luận");
    section.append(summary, list, next, feedback);
    if (user) {
      const form = element("form");
      const input = element("textarea");
      input.setAttribute("aria-label", "Nội dung bình luận");
      input.placeholder = "Viết bình luận…";
      input.required = true;
      input.maxLength = 1000;
      const button = element("button", "Gửi bình luận");
      button.className = "btn gold";
      form.append(input, button);
      form.onsubmit = async event => {
        event.preventDefault();
        if (button.disabled || !input.value.trim()) return;
        button.disabled = true;
        const { error } = await sb.from("community_comments")
          .insert({ post_id: postId, body: input.value.trim() });
        if (error) feedback.textContent = "Chưa gửi được bình luận. Vui lòng thử lại.";
        else { form.reset(); summary.textContent = "Bình luận · " + (++count); await fetchComments(); }
        button.disabled = false;
      };
      section.append(form);
    }
    if (first && count) section.open = true;
    return section;
  }

  const photo = postForm.elements.image;
  const photoName = get("communityPhotoName");
  get("communityPhoto").onclick = () => photo.click();
  function syncPhoto() {
    photoName.textContent = photo.files[0]?.name || "";
    photoName.hidden = !photoName.textContent;
  }
  photo.addEventListener("change", syncPhoto);

  postForm.onsubmit = async event => {
    event.preventDefault();
    const button = postForm.querySelector("button");
    const feedback = get("communityPostStatus");
    if (!user || button.disabled || !postForm.elements.body.value.trim()) return;
    const file = postForm.elements.image.files[0];
    if (file && (file.size > 5242880 || !["image/jpeg","image/png","image/webp"].includes(file.type))) {
      feedback.textContent = "Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.";
      return;
    }
    button.disabled = true;
    feedback.textContent = "Đang gửi bài…";
    const id = crypto.randomUUID();
    const path = user.id + "/" + id;
    const bucket = sb.storage.from("community-images");
    try {
      if (file) {
        const { error } = await bucket.upload(path, file);
        if (error) throw error;
      }
      const { error } = await sb.from("community_posts").insert({
        id, body: postForm.elements.body.value.trim(), has_image: Boolean(file)
      });
      if (error) throw error;
      postForm.reset();
      syncPhoto();
      feedback.textContent = "Đã gửi bài. Bài sẽ hiện sau khi được duyệt.";
      if (view === "pending") await load();
      if (!get("communityOwn").hidden) await loadOwn();
    } catch {
      if (file) await bucket.remove([path]).catch(() => {});
      feedback.textContent = "Chưa xác nhận được bài đã gửi. Vui lòng thử lại sau.";
    } finally { button.disabled = false; }
  };

  async function loadOwn() {
    const list = get("communityOwnList");
    list.textContent = "Đang tải…";
    const { data, error } = await sb.from("community_posts").select("id,author_id,body,status")
      .eq("author_id", user.id).neq("status", "removed").order("created_at", { ascending: false }).limit(10);
    if (error || !data?.length) {
      list.textContent = error ? "Chưa tải được bài của bạn." : "Bạn chưa đăng bài.";
      return;
    }
    list.replaceChildren(...data.map(post => {
      const item = element("div");
      item.className = "community-own-item";
      const title = post.body.split("\n")[0];
      item.append(element("strong", title.length > 80 ? title.slice(0, 80) + "…" : title),
        element("span", { approved: "Đã duyệt", pending: "Đang chờ duyệt", rejected: "Đã từ chối" }[post.status]));
      const actions = postActions(post);
      if (actions) item.append(actions);
      return item;
    }));
  }

  async function loadMember() {
    get("communityProfile").hidden = false;
    document.querySelector(".community-main").classList.add("community-member-view");
    const feedback = get("communityProfileStatus");
    const button = get("communityFollow");
    if (!validMember.test(member)) {
      feedback.textContent = "Đường dẫn hồ sơ không hợp lệ.";
      status.textContent = "";
      return;
    }
    const { data, error } = await sb.rpc("community_member", { p_member: member }).maybeSingle();
    if (error || (!data && member.toLowerCase() !== user?.id)) {
      feedback.textContent = error ? "Chưa tải được hồ sơ thành viên." : "Hồ sơ này chưa có hoạt động công khai.";
      status.textContent = "";
      return;
    }
    const name = data?.display_name || user?.user_metadata?.full_name?.trim() || "Bạn";
    const id = member.toLowerCase();
    await loadAppearances([id]);
    const title = get("communityMemberName");
    title.textContent = name;
    if (appearances.get(id)?.verified) title.append(verifiedBadge());
    const avatar = get("communityMemberAvatar");
    paintAvatar(avatar, id, name);
    if (id === user?.id && !canModerate) enableAvatarUpload(id, name, avatar);
    let following = data?.is_following === true;
    let followers = Number(data?.followers || 0);
    function renderFollow() {
      get("communityMemberFollowers").textContent = followers.toLocaleString("vi-VN") + " người theo dõi";
      button.textContent = following ? "Bỏ theo dõi" : "Theo dõi";
      button.classList.toggle("outline", following);
      button.classList.toggle("gold", !following);
      button.setAttribute("aria-pressed", String(following));
    }
    renderFollow();
    const ownProfile = member.toLowerCase() === user?.id;
    button.hidden = ownProfile;
    if (ownProfile) feedback.textContent = "Đây là hồ sơ của bạn.";
    button.onclick = async () => {
      if (!user) { location.assign("/account/"); return; }
      button.disabled = true;
      feedback.textContent = "";
      try {
        const follows = sb.from("community_follows");
        const { error } = following
          ? await follows.delete().eq("member_id", member)
          : await follows.insert({ member_id: member });
        if (error && error.code !== "23505") throw error;
        const { data: updated, error: refreshError } = await sb.rpc("community_member", { p_member: member }).maybeSingle();
        if (refreshError || !updated) throw refreshError || new Error("Member unavailable");
        following = updated.is_following === true;
        followers = Number(updated.followers);
        renderFollow();
        feedback.textContent = following ? "Đã theo dõi " + name + "." : "Đã bỏ theo dõi " + name + ".";
      } catch { feedback.textContent = "Chưa cập nhật được lượt theo dõi. Vui lòng thử lại."; }
      finally { button.disabled = false; }
    };
    more.onclick = () => load(false);
    await load();
  }

  function enableAvatarUpload(id, name, avatar) {
    const form = get("communityAvatarForm");
    const feedback = get("communityAvatarStatus");
    const button = form.querySelector("button");
    form.hidden = false;
    form.onsubmit = async event => {
      event.preventDefault();
      const file = form.elements.avatar.files[0];
      if (!file || button.disabled) return;
      if (file.size > 2097152 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        feedback.textContent = "Chọn ảnh JPG, PNG hoặc WebP tối đa 2 MB.";
        return;
      }
      button.disabled = true;
      feedback.textContent = "Đang tải ảnh…";
      try {
        const { error } = await sb.storage.from("community-avatars")
          .upload(avatarPath(id), file, { upsert: true, contentType: file.type, cacheControl: "60" });
        if (error) throw error;
        appearances.set(id, { avatar_version: new Date().toISOString(), verified: false });
        paintAvatar(avatar, id, name);
        await load();
        form.reset();
        feedback.textContent = "Đã cập nhật ảnh đại diện.";
      } catch { feedback.textContent = "Chưa cập nhật được ảnh. Vui lòng thử lại."; }
      finally { button.disabled = false; }
    };
  }

  async function start() {
    if (!sb) { status.textContent = "Chưa kết nối được Cộng đồng."; return; }
    const { data } = await sb.auth.getSession();
    user = data.session?.user;
    if (user?.is_anonymous) user = null;
    let profile;
    if (user) {
      ({ data: profile } = await sb.from("profiles").select("is_admin,full_name").eq("id", user.id).maybeSingle());
      canModerate = profile?.is_admin === true;
    }
    if (member !== null) { await loadMember(); return; }
    if (user) {
      postForm.hidden = false;
      const name = profile?.full_name?.trim() || "Bạn";
      await loadAppearances([user.id]);
      paintAvatar(get("communityComposerAvatar"), user.id, name);
      get("communityOwnProfile").href = "/cong-dong/?thanh-vien=" + encodeURIComponent(user.id);
      get("communityLogin").hidden = true;
      const own = get("communityOwn");
      const toggle = get("communityOwnToggle");
      toggle.hidden = false;
      toggle.onclick = () => {
        own.hidden = !own.hidden;
        toggle.setAttribute("aria-expanded", String(!own.hidden));
        if (!own.hidden) void loadOwn();
      };
      if (matchMedia("(min-width: 800px)").matches) toggle.click();
      else toggle.addEventListener("click", () => {
        if (!own.hidden) own.scrollIntoView({ block: "nearest" });
      });
    }
    const tab = get("communityModerate");
    tab.hidden = !canModerate;
    const reports = get("communityReports");
    reports.hidden = !canModerate;
    if (canModerate && location.hash === "#duyet") view = "pending";
    function syncTab() {
      tab.textContent = view === "pending" ? "Bài đã duyệt" : "Bài chờ duyệt";
      reports.textContent = view === "reports" ? "Về bảng tin" : "Báo cáo bài viết";
    }
    tab.onclick = () => { view = view === "pending" ? "approved" : "pending"; syncTab(); void load(); };
    reports.onclick = () => { view = view === "reports" ? "approved" : "reports"; syncTab(); void load(); };
    syncTab();
    for (const button of topicButtons) button.onclick = () => {
      topic = topic === button.dataset.topic ? "" : button.dataset.topic;
      view = "approved";
      syncTab();
      for (const candidate of topicButtons) candidate.setAttribute("aria-pressed", String(candidate.dataset.topic === topic));
      void load();
    };
    more.onclick = () => load(false);
    await load();
  }
  void start().catch(() => { status.textContent = "Chưa tải được Cộng đồng. Vui lòng tải lại trang."; });
})();

