(() => {
"use strict";
document.body.insertAdjacentHTML("beforeend", `<div class="site-support">
  <button type="button" id="homeChatToggle" aria-controls="supportChannels" aria-expanded="false">
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a9 9 0 0 1-9 9c-1.4 0-2.7-.3-3.9-.9L3 21l1.4-4.7a9 9 0 1 1 16.6-4.8Z"/></svg>
    <span class="support-sr-only">Hỗ trợ khách hàng</span><span id="chatFabBadge" aria-label="Tin nhắn mới" hidden>•</span>
  </button>
  <section id="supportChannels" class="support-channels" aria-labelledby="supportTitle" hidden>
    <header><h2 id="supportTitle">Liên hệ với chúng tôi</h2><button id="supportClose" type="button" aria-label="Đóng hỗ trợ">&times;</button></header>
    <a href="mailto:admin@phatdatagency.id.vn"><span aria-hidden="true">✉</span>admin@phatdatagency.id.vn</a>
    <a href="https://zalo.me/0815078115" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">▤</span>Zalo: 0815078115</a>
    <button id="supportLiveChat" type="button"><span aria-hidden="true">☏</span>Chat trực tiếp</button>
  </section>
<div class="chat-panel" id="chatPanel" hidden role="region" aria-label="Chat hỗ trợ">
  <!-- HEADER -->
  <div class="chat-panel-head">
    <div>
      <h4>Chat hỗ trợ</h4>
      <div class="chp-sub" id="chatPanelSub">Phatdatagency</div>
    </div>
    <button id="homeChatClose" aria-label="Đóng chat">&times;</button>
  </div>

  <!-- MÀN HÌNH 1: MỞ CASE MỚI -->
  <div class="chat-start" id="chatStartView">
    <p class="warn-box">Cuộc trò chuyện tự đóng sau 3 ngày.</p>
    <label for="chatStartName">Họ tên của bạn</label>
    <input type="text" id="chatStartName" maxlength="100" placeholder="Nguyễn Văn A">
    <label for="chatStartContact">Số điện thoại hoặc email (để tiện liên hệ lại)</label>
    <input type="text" id="chatStartContact" maxlength="160" placeholder="09xxxxxxxx hoặc email">
    <div class="err" id="chatStartErr" role="status"></div>
    <button class="btn gold" style="width:100%;" id="homeChatStart">Tôi hiểu, bắt đầu chat</button>
  </div>

  <!-- MÀN HÌNH 2: ĐANG CHAT -->
  <div class="chat-body" id="chatBody" style="display:none;"></div>
  <div class="chat-input-row" id="chatInputRow" style="display:none;">
    <input type="text" id="chatInputMsg" aria-label="Tin nhắn" placeholder="Nhập tin nhắn..." maxlength="1000">
    <button id="homeChatSend" aria-label="Gửi">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
    </button>
  </div>

  <!-- MÀN HÌNH 3: CASE ĐÃ ĐÓNG -->
  <div class="chat-closed-note" id="chatClosedView" style="display:none;">
    Case chat này đã đóng (quá 3 ngày).<br>
    <button class="btn gold btn-sm" style="margin-top:14px;" id="homeChatReset">Mở case mới</button>
  </div>
</div>
</div>`);
const toggle = document.getElementById("homeChatToggle");
const channels = document.getElementById("supportChannels");
const panel = document.getElementById("chatPanel");
const config = window.pdaServiceConfig;
let regular, guest, sb;
let supportInvoker = toggle;
const startButton = document.getElementById("homeChatStart");
const startError = document.getElementById("chatStartErr");
function isBackendConfigured() { return Boolean(sb); }

function showChannels(visible) {
  channels.hidden = !visible;
  toggle.setAttribute("aria-expanded", String(visible));
}

function openLiveChat(event) {
  supportInvoker = event.currentTarget.id === "supportLiveChat" ? toggle : event.currentTarget;
  showChannels(false);
  if (!panel.hidden) return;
  if (window.supabase?.createClient && config) {
    regular ||= window.supabase.createClient(config.url, config.key);
    guest ||= window.supabase.createClient(config.url, config.key, {auth:{storageKey:"pda-home-chat-guest"}});
    sb ||= regular;
    startError.classList.remove("show");
  }
  toggleChatPanel();
  document.getElementById("homeChatClose").focus();
}

toggle.addEventListener("click", () => {
  if (!panel.hidden) toggleChatPanel();
  showChannels(channels.hidden);
});
document.getElementById("supportClose").addEventListener("click", () => {
  showChannels(false);
  toggle.focus();
});
document.getElementById("supportLiveChat").addEventListener("click", openLiveChat);
for (const button of document.querySelectorAll("[data-open-live-support]")) {
  button.hidden = false;
  button.addEventListener("click", openLiveChat);
}
function closeLiveChat() {
  toggleChatPanel();
  supportInvoker.focus();
}
document.getElementById("homeChatClose").addEventListener("click", closeLiveChat);
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (!panel.hidden) closeLiveChat();
  else if (!channels.hidden) {
    showChannels(false);
    toggle.focus();
  }
});
document.getElementById("homeChatStart").addEventListener("click", async event => {
  const button = event.currentTarget;
  if (button.disabled) return;
  button.disabled = true;
  try { await handleStartChatCase(); } finally { button.disabled = false; }
});
document.getElementById("homeChatSend").addEventListener("click", sendChatMessage);
document.getElementById("chatInputMsg").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); void sendChatMessage(); }
});
document.getElementById("homeChatReset").addEventListener("click", resetChatToStart);
let chatChannel = null;
let chatPanelOpen = false;
let chatWidgetInited = false;

function toggleChatPanel(){
  chatPanelOpen = !panel.classList.contains('show');
  panel.classList.toggle('show', chatPanelOpen);
  panel.hidden = !chatPanelOpen;
  if(chatPanelOpen){
    document.getElementById('chatFabBadge').hidden = true;
    if(!chatWidgetInited){
      chatWidgetInited = Boolean(sb);
      startButton.disabled = true;
      void initChatWidget().finally(() => { startButton.disabled = !sb; });
    }
  }
}

/* Đảm bảo trình duyệt có phiên đăng nhập (kể cả ẩn danh) trước khi chạm vào chat_cases/chat_messages */
async function ensureChatAuth(){
  const { data: account } = await regular.auth.getSession();
  sb = account?.session ? regular : guest;
  const { data: sessionData } = await sb.auth.getSession();
  if(sessionData?.session) return sessionData.session.user.id;

  const { data, error } = await sb.auth.signInAnonymously();
  if(error) throw error;
  return data.user.id;
}

async function initChatWidget(){
  if(!isBackendConfigured()){
    document.getElementById('chatStartErr').textContent = 'Chat chưa khả dụng lúc này.';
    document.getElementById('chatStartErr').classList.add('show');
    return;
  }

  try{
    const uid = await ensureChatAuth();
    // RLS tự lọc chỉ trả về case thuộc uid của trình duyệt này -> không cần tự quản lý "mã bí mật" nữa
    const { data: cases, error } = await sb.from('chat_cases').select('*').eq('user_id', uid).order('created_at', { ascending:false }).limit(1);
    if(error) throw error;
    const kase = cases?.[0];
    if(!kase) return showChatStartView();

    const ageMs = Date.now() - new Date(kase.created_at).getTime();
    const isOpen = kase.status === 'open' && ageMs < 3 * 24 * 60 * 60 * 1000;

    if(!isOpen) return showChatClosedView();

    window._activeChatCase = { id: kase.id, code: kase.case_code, name: kase.customer_name };
    document.getElementById('chatPanelSub').textContent = 'Mã case: ' + kase.case_code;
    await loadChatMessages(kase.id);
    subscribeChatRealtime(kase.id);
    showChatThreadView();
  } catch(e){
    console.warn('Chat init lỗi:', e.message);
    showChatStartView();
  }
}

function showChatStartView(){
  document.getElementById('chatStartView').style.display = 'block';
  document.getElementById('chatBody').style.display = 'none';
  document.getElementById('chatInputRow').style.display = 'none';
  document.getElementById('chatClosedView').style.display = 'none';
  document.getElementById('chatPanelSub').textContent = 'Phatdatagency';
}
function showChatThreadView(){
  document.getElementById('chatStartView').style.display = 'none';
  document.getElementById('chatBody').style.display = 'flex';
  document.getElementById('chatInputRow').style.display = 'flex';
  document.getElementById('chatClosedView').style.display = 'none';
}
function showChatClosedView(){
  document.getElementById('chatStartView').style.display = 'none';
  document.getElementById('chatBody').style.display = 'none';
  document.getElementById('chatInputRow').style.display = 'none';
  document.getElementById('chatClosedView').style.display = 'block';
}

function resetChatToStart(){
  if(chatChannel){ sb.removeChannel(chatChannel); chatChannel = null; }
  window._activeChatCase = null;
  document.getElementById('chatStartName').value = '';
  document.getElementById('chatStartContact').value = '';
  showChatStartView();
}

async function handleStartChatCase(){
  const name = document.getElementById('chatStartName').value.trim();
  const contact = document.getElementById('chatStartContact').value.trim();
  const errBox = document.getElementById('chatStartErr');
  errBox.classList.remove('show');

  if(!name){
    errBox.textContent = 'Vui lòng nhập họ tên.';
    errBox.classList.add('show');
    return;
  }

  const caseCode = 'CASE-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2,6).toUpperCase();

  try{
    const uid = await ensureChatAuth();
    const { data, error } = await sb.from('chat_cases').insert({
      case_code: caseCode, customer_name: name, customer_contact: contact || null,
      status: 'open', user_id: uid
    }).select().single();
    if(error) throw error;

    window._activeChatCase = { id: data.id, code: data.case_code, name };
    document.getElementById('chatPanelSub').textContent = 'Mã case: ' + data.case_code;

    await loadChatMessages(data.id);
    subscribeChatRealtime(data.id);
    showChatThreadView();
  } catch(e){
    errBox.textContent = 'Chưa mở được cuộc trò chuyện. Vui lòng thử lại hoặc liên hệ qua trang dịch vụ.';
    errBox.classList.add('show');
  }
}

async function loadChatMessages(caseId){
  const { data, error } = await sb.from('chat_messages').select('*').eq('case_id', caseId).order('created_at', { ascending: true });
  if(error) return;
  const body = document.getElementById('chatBody');
  body.innerHTML = data.map(renderChatBubble).join('');
  body.scrollTop = body.scrollHeight;
}

function renderChatBubble(m){
  const time = new Date(m.created_at).toLocaleTimeString('vi-VN', { hour:'2-digit', minute:'2-digit' });
  const escFn = (typeof escapeHtmlAnn === 'function') ? escapeHtmlAnn : (s)=>String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  return `<div class="chat-msg ${m.sender_type === 'customer' ? 'customer' : 'admin'}">
    ${escFn(m.message)}
    <div class="cm-time">${time}</div>
  </div>`;
}

function subscribeChatRealtime(caseId){
  if(chatChannel) sb.removeChannel(chatChannel);
  chatChannel = sb.channel('chat-case-' + caseId)
    .on('postgres_changes', { event:'INSERT', schema:'public', table:'chat_messages', filter:`case_id=eq.${caseId}` }, (payload) => {
      const body = document.getElementById('chatBody');
      body.insertAdjacentHTML('beforeend', renderChatBubble(payload.new));
      body.scrollTop = body.scrollHeight;
      if(payload.new.sender_type === 'admin' && !chatPanelOpen){
        const badge = document.getElementById('chatFabBadge');
        badge.hidden = false;
      }
    })
    .subscribe();
}

async function sendChatMessage(){
  const input = document.getElementById('chatInputMsg');
  const text = input.value.trim();
  if(!text || !window._activeChatCase) return;
  input.value = '';
  try{
    const { error } = await sb.from('chat_messages').insert({
      case_id: window._activeChatCase.id, sender_type: 'customer',
      sender_name: window._activeChatCase.name, message: text
    });
    if(error) throw error;
    await sb.from('chat_cases').update({ last_message_at: new Date().toISOString() }).eq('id', window._activeChatCase.id);
  } catch(e){
    if (!input.value) input.value = text;
    document.getElementById('chatPanelSub').textContent = 'Chưa gửi được tin nhắn. Vui lòng thử lại.';
  }
}
})();
