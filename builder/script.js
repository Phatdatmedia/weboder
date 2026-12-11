(() => {
'use strict';
const SUPABASE_URL='https://npsylbxggliczhtnzzgl.supabase.co';
// Dùng đúng Supabase project và anon key hiện có của website chính.
const EXISTING_ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wc3lsYnhnZ2xpY3podG56emdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4OTg0NTcsImV4cCI6MjA5ODQ3NDQ1N30.sSe3zD5A2EjOnwTmGLAifzPGOn0xQwMSYTqXbAKZrig';
// Dùng đúng storage key mặc định của tài khoản Phatdatagency trên cùng Supabase project.
// Khai báo tường minh để Builder đọc cùng phiên đăng nhập với /account/.
const sb=window.supabase.createClient(SUPABASE_URL,EXISTING_ANON,{
  auth:{
    storage:window.localStorage,
    storageKey:'sb-npsylbxggliczhtnzzgl-auth-token',
    persistSession:true,
    autoRefreshToken:true,
    detectSessionInUrl:true
  }
});
const $=id=>document.getElementById(id);let user=null,sites=[],currentSite=null,editor=null,saveTimer=null,dirty=false;
const money=n=>new Intl.NumberFormat('vi-VN').format(n)+'đ';
function toast(s){const t=$('toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
function setSaveState(s,cls=''){ $('saveState').textContent=s;$('saveState').className='save-state '+cls; }
function showModal(html){$('modalBody').innerHTML=html;$('modal').classList.remove('hidden')}
function hideModal(){$('modal').classList.add('hidden')}
$('modalClose').onclick=hideModal;$('modal').addEventListener('click',e=>{if(e.target===$('modal'))hideModal()});
function designPrice(count){return 100000+Math.max(0,count-1)*100000}
function currentProject(){return editor?editor.getProjectData():{pages:[]}}
function markDirty(){dirty=true;setSaveState('Chưa lưu');clearTimeout(saveTimer);saveTimer=setTimeout(saveSite,1200)}
function initEditor(data){if(editor){editor.destroy();editor=null}editor=grapesjs.init({container:'#gjs',height:'100%',width:'auto',fromElement:false,storageManager:false,panels:{defaults:[{id:'commands',buttons:[{id:'undo',className:'fa fa-undo',command:'core:undo',attributes:{title:'Hoàn tác'}},{id:'redo',className:'fa fa-repeat',command:'core:redo',attributes:{title:'Làm lại'}}]}]},blockManager:{appendTo:'#gjs-blocks'},selectorManager:{componentFirst:true},styleManager:{appendTo:'#gjs-styles',sectors:[{name:'Kích thước',open:true,buildProps:['width','min-height','padding','margin']},{name:'Chữ',open:false,buildProps:['font-family','font-size','font-weight','letter-spacing','color','line-height','text-align']},{name:'Nền',open:false,buildProps:['background-color','background','border','border-radius','box-shadow']} ]},traitManager:{appendTo:'#gjs-traits'},canvas:{styles:['https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap']}});
 editor.BlockManager.add('section-basic',{label:'Section',category:'Cấu trúc',content:'<section style="padding:70px 24px;max-width:1100px;margin:auto"><h1>Tiêu đề của bạn</h1><p>Thêm nội dung giới thiệu tại đây.</p></section>'});
 editor.BlockManager.add('hero-basic',{label:'Hero',category:'Cấu trúc',content:'<section style="padding:90px 24px;text-align:center;background:#f7f4ed"><h1 style="font-size:48px">Tiêu đề website</h1><p>Mô tả ngắn về thương hiệu hoặc dịch vụ của bạn.</p><a href="#contact" style="display:inline-block;padding:13px 22px;background:#e8bd48;color:#211c16;text-decoration:none;border-radius:8px">Liên hệ ngay</a></section>'});
 editor.BlockManager.add('text-basic',{label:'Văn bản',category:'Nội dung',content:'<div style="padding:24px"><h2>Tiêu đề nội dung</h2><p>Nhập nội dung của bạn tại đây.</p></div>'});
 editor.BlockManager.add('image-basic',{label:'Hình ảnh',category:'Nội dung',content:'<img src="https://placehold.co/1200x600?text=Your+Image" style="width:100%;height:auto;display:block">'});
 editor.BlockManager.add('button-basic',{label:'Nút bấm',category:'Nội dung',content:'<a href="#" style="display:inline-block;padding:12px 20px;background:#e8bd48;color:#211c16;text-decoration:none;border-radius:8px">Nút bấm</a>'});
 editor.BlockManager.add('columns-basic',{label:'2 cột',category:'Bố cục',content:'<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;padding:24px"><div><h3>Cột thứ nhất</h3><p>Nội dung…</p></div><div><h3>Cột thứ hai</h3><p>Nội dung…</p></div></div>'});
 editor.on('update',markDirty);if(data&&data.pages&&data.pages.length)editor.loadProjectData(data);else editor.setComponents('<section style="padding:90px 24px;text-align:center;background:#f7f4ed"><h1 style="font-size:48px">Website của bạn bắt đầu từ đây</h1><p>Kéo thả thành phần từ thanh công cụ bên trái để thiết kế.</p></section>');
 refreshPages();
}
function refreshPages(selected){if(!editor)return;const pages=editor.Pages.getAll();const sel=$('pageSelect');sel.innerHTML='';pages.forEach((p,i)=>{const o=document.createElement('option');o.value=p.getId();o.textContent=p.get('name')||`Trang ${i+1}`;sel.appendChild(o)});const active=selected||editor.Pages.getSelected()?.getId()||pages[0]?.getId();if(active){sel.value=active;editor.Pages.select(active)}$('pageCount').textContent=`${pages.length} trang · ${money(designPrice(pages.length))}`}
async function loadSites(){const {data,error}=await sb.from('builder_sites').select('id,name,project_data,page_count,updated_at').order('updated_at',{ascending:false});if(error){$('siteList').innerHTML=`<div class="empty">Chưa đọc được dữ liệu Builder. Hãy kiểm tra đã chạy SQL thiết lập chưa.<br>${error.message}</div>`;return}sites=data||[];renderSites();if(!currentSite&&sites.length)openSite(sites[0].id);else if(!sites.length)createSite()}
function renderSites(){$('siteList').innerHTML='';if(!sites.length){$('siteList').innerHTML='<div class="empty">Bạn chưa có website nào. Bấm “Tạo mới” để bắt đầu.</div>';return}sites.forEach(s=>{const d=document.createElement('div');d.className='site-item'+(s.id===currentSite?.id?' active':'');d.innerHTML=`<b>${escapeHtml(s.name)}</b><small>${s.page_count||1} trang · Cập nhật ${new Date(s.updated_at).toLocaleDateString('vi-VN')}</small>`;d.onclick=()=>openSite(s.id);$('siteList').appendChild(d)})}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function createSite(){const name=`Website ${sites.length+1}`;const {data,error}=await sb.from('builder_sites').insert({owner_id:user.id,name,project_data:{pages:[]},page_count:1}).select().single();if(error){toast('Không tạo được website: '+error.message);return}sites.unshift(data);openSite(data.id)}
function openSite(id){const s=sites.find(x=>x.id===id);if(!s)return;currentSite=s;$('siteName').value=s.name;initEditor(s.project_data||{});renderSites();dirty=false;setSaveState('Đã lưu','saved')}
async function saveSite(){if(!currentSite||!editor||!user)return;setSaveState('Đang lưu…','saving');const project=currentProject(),count=editor.Pages.getAll().length;const {data,error}=await sb.from('builder_sites').update({name:$('siteName').value.trim()||'Website chưa đặt tên',project_data:project,page_count:count,updated_at:new Date().toISOString()}).eq('id',currentSite.id).select().single();if(error){setSaveState('Lỗi lưu');toast('Lưu thất bại: '+error.message);return}currentSite=data;sites=sites.map(x=>x.id===data.id?data:x);dirty=false;setSaveState('Đã lưu','saved');renderSites();refreshPages()}
$('newSiteBtn').onclick=createSite;$('saveBtn').onclick=saveSite;$('siteName').addEventListener('input',markDirty);
$('addPageBtn').onclick=()=>{if(!editor)return;const n=editor.Pages.getAll().length+1;const p=editor.Pages.add({name:`Trang ${n}`,component:`<section style="padding:70px 24px;max-width:1100px;margin:auto"><h1>Trang ${n}</h1><p>Bắt đầu thiết kế nội dung trang này.</p></section>`});editor.Pages.select(p);refreshPages(p.getId());markDirty()};
$('pageSelect').onchange=e=>editor?.Pages.select(e.target.value);
$('deletePageBtn').onclick=()=>{if(!editor)return;const pages=editor.Pages.getAll();if(pages.length<=1){toast('Website cần ít nhất một trang.');return}const active=editor.Pages.getSelected();const idx=pages.findIndex(p=>p.getId()===active?.getId());editor.Pages.remove(active);const remain=editor.Pages.getAll();editor.Pages.select(remain[Math.max(0,idx-1)]);refreshPages();markDirty()};
$('deviceDesktop').onclick=()=>{editor?.setDevice('Desktop');$('deviceDesktop').classList.add('active');$('deviceMobile').classList.remove('active')};$('deviceMobile').onclick=()=>{editor?.setDevice('Mobile portrait');$('deviceMobile').classList.add('active');$('deviceDesktop').classList.remove('active')};
$('previewBtn').onclick=()=>{if(!editor)return;const html=editor.getHtml(),css=editor.getCss();const w=window.open('','_blank');if(!w){toast('Trình duyệt đang chặn cửa sổ xem trước.');return}w.document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body>${html}</body></html>`);w.document.close()};
async function showCheckout(){const count=editor.Pages.getAll().length,price=designPrice(count);const {data:paid}=await sb.from('builder_orders').select('amount').eq('site_id',currentSite.id).eq('owner_id',user.id).eq('order_type','design').eq('status','paid');const paidTotal=(paid||[]).reduce((n,x)=>n+Number(x.amount||0),0);const due=Math.max(0,price-paidTotal);showModal(`<h2>Chi phí website</h2><p>Giá được tính theo số trang của dự án hiện tại.</p><div class="price-line"><span>${count} trang thiết kế</span><b>${money(price)}</b></div><div class="price-line"><span>Đã thanh toán</span><b>${money(paidTotal)}</b></div><div class="price-line"><span>Còn phải thanh toán</span><b>${money(due)}</b></div><div class="price-line"><span>Phí xuất mã nguồn (150%)</span><b>${money(price*1.5)}</b></div><p>Phí tên miền/DNS chưa bao gồm. Thanh toán được xác nhận qua webhook PayOS.</p><div class="modal-actions"><button class="btn" onclick="document.getElementById('modal').classList.add('hidden')">Đóng</button><button class="btn primary" id="payDesign" ${due===0?'disabled':''}>${due===0?'Đã thanh toán đủ':'Thanh toán phần còn lại'}</button></div>`);if(due>0)$('payDesign').onclick=()=>createPayment('design',due)}
async function createPayment(kind,amount){if(dirty)await saveSite();const code='BLD'+Date.now().toString().slice(-10);const {data:ord,error}=await sb.from('builder_orders').insert({owner_id:user.id,site_id:currentSite.id,order_code:code,order_type:kind,amount,status:'pending',page_count:editor.Pages.getAll().length,project_snapshot:currentProject()}).select().single();if(error){toast('Không tạo được đơn: '+error.message);return}const {data:pay,error:payErr}=await sb.functions.invoke('create-payos-link',{body:{orderCode:code,amount,description:code,returnUrl:'https://phatdatagency.id.vn/payment-success',cancelUrl:'https://phatdatagency.id.vn/payment-cancel'}});if(payErr||!pay?.ok||!pay.checkoutUrl){toast('Chưa tạo được liên kết thanh toán. Kiểm tra cấu hình PayOS.');console.error(payErr,pay);return}window.location.href=pay.checkoutUrl}
$('checkoutBtn').onclick=showCheckout;
$('exportBtn').onclick=async()=>{if(dirty)await saveSite();const count=editor.Pages.getAll().length,price=designPrice(count);const {data:designs,error:designErr}=await sb.from('builder_orders').select('amount').eq('site_id',currentSite.id).eq('owner_id',user.id).eq('order_type','design').eq('status','paid');if(designErr){toast('Không kiểm tra được thanh toán thiết kế.');return}const designPaid=(designs||[]).reduce((n,x)=>n+Number(x.amount||0),0);if(designPaid<price){showModal(`<h2>Chưa thanh toán đủ thiết kế</h2><p>Để xuất mã nguồn, cần thanh toán đủ giá thiết kế hiện tại.</p><div class="price-line"><span>Giá thiết kế</span><b>${money(price)}</b></div><div class="price-line"><span>Đã thanh toán</span><b>${money(designPaid)}</b></div><div class="price-line"><span>Còn thiếu</span><b>${money(price-designPaid)}</b></div><div class="modal-actions"><button class="btn primary" id="payDesignDue">Thanh toán phần còn thiếu</button></div>`);$('payDesignDue').onclick=()=>createPayment('design',price-designPaid);return}const {data:orders,error}=await sb.from('builder_orders').select('id,project_snapshot').eq('site_id',currentSite.id).eq('owner_id',user.id).eq('order_type','export').eq('status','paid').order('paid_at',{ascending:false}).limit(1);if(error){toast('Không kiểm tra được quyền xuất mã nguồn.');return}if(!orders?.length){showModal(`<h2>Mở khóa xuất mã nguồn</h2><p>Phí xuất mã nguồn bằng 150% giá thiết kế.</p><div class="price-line"><span>Giá thiết kế</span><b>${money(price)}</b></div><div class="price-line"><span>Phí xuất mã nguồn</span><b>${money(price*1.5)}</b></div><div class="modal-actions"><button class="btn" onclick="document.getElementById('modal').classList.add('hidden')">Để sau</button><button class="btn primary" id="payExport">Thanh toán và mở khóa</button></div>`);$('payExport').onclick=()=>createPayment('export',Math.round(price*1.5));return}await exportZip(orders[0].project_snapshot)};
async function exportZip(snapshot){const zip=new JSZip();const exportHost=document.createElement('div');exportHost.style.display='none';document.body.appendChild(exportHost);const exportEditor=grapesjs.init({container:exportHost,storageManager:false,panels:{defaults:[]}});exportEditor.loadProjectData(snapshot||currentProject());const pages=exportEditor.Pages.getAll();pages.forEach((p,i)=>{exportEditor.Pages.select(p);const name=(p.get('name')||`page-${i+1}`).toLowerCase().replace(/[^a-z0-9\-]+/g,'-').replace(/^-|-$/g,'')||`page-${i+1}`;const html=`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(p.get('name')||name)}</title><link rel="stylesheet" href="style.css"></head><body>${exportEditor.getHtml()}</body></html>`;zip.file(`${name}.html`,html)});exportEditor.Pages.select(pages[0]);zip.file('style.css',exportEditor.getCss());exportEditor.destroy();exportHost.remove();zip.file('README.txt','Website được xuất từ Phatdatagency Website Builder.\nCác trang HTML nằm ở thư mục gốc. CSS dùng chung: style.css.\nLưu ý: kiểm tra lại đường dẫn ảnh và liên kết trước khi đưa website lên hosting.');const blob=await zip.generateAsync({type:'blob'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${(currentSite.name||'website').replace(/[^a-z0-9-_]/gi,'-')}-source.zip`;a.click();URL.revokeObjectURL(a.href);toast('Đã tạo file mã nguồn.')}
$('domainBtn').onclick=()=>{showModal(`<h2>Yêu cầu kết nối tên miền</h2><p>Nhập tên miền bạn đang sở hữu. Nhân viên Phatdatagency sẽ kiểm tra hạ tầng và phản hồi cấu hình DNS cùng chi phí trước khi thực hiện.</p><label>Tên miền</label><input id="domainInput" class="field" placeholder="tenmiencuaban.vn"><label>Ghi chú (không bắt buộc)</label><input id="domainNote" class="field" placeholder="Nhà cung cấp tên miền…"><div class="modal-actions"><button class="btn" onclick="document.getElementById('modal').classList.add('hidden')">Hủy</button><button id="sendDomain" class="btn primary">Gửi yêu cầu</button></div>`);$('sendDomain').onclick=async()=>{const domain=$('domainInput').value.trim().toLowerCase();if(!/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(domain)){toast('Tên miền chưa đúng định dạng.');return}const {error}=await sb.from('builder_domains').insert({owner_id:user.id,site_id:currentSite.id,domain,note:$('domainNote').value.trim(),status:'pending'});if(error){toast('Gửi yêu cầu thất bại: '+error.message);return}hideModal();toast('Đã gửi yêu cầu kết nối tên miền.')};};
$('logoutBtn').onclick=async()=>{await sb.auth.signOut();location.href='/account/'};
let authStarted=false;
async function enterBuilder(session){
  if(!session?.user || authStarted) return;
  authStarted=true;
  user=session.user;
  $('authState').classList.add('hidden');
  $('app').classList.remove('hidden');
  try { await loadSites(); }
  catch(error){ console.error('Builder data initialization error:',error); toast('Không tải được dữ liệu Builder. Xem Console.'); }
}
function showAuthError(message){
  if(authStarted) return;
  $('authState').classList.remove('hidden');
  const p=$('authState').querySelector('p');
  if(p && message) p.textContent=message;
}
async function boot(){
  try {
    const {data,error}=await sb.auth.getSession();
    if(error) throw error;
    if(data?.session?.user) return enterBuilder(data.session);
    // Distinguish missing session from an initialization failure.
    console.warn('[Builder auth] getSession returned no session', {origin:location.origin});
    showAuthError('Không tìm thấy phiên đăng nhập ở origin hiện tại.');
  } catch(error){
    console.error('[Builder auth] getSession failed:',error);
    showAuthError('Không đọc được phiên đăng nhập: '+(error?.message||'Lỗi xác thực'));
  }
}
sb.auth.onAuthStateChange((event,session)=>{
  console.debug('[Builder auth event]',event,!!session?.user);
  if(event==='SIGNED_OUT') { location.href='/account/'; return; }
  if((event==='INITIAL_SESSION'||event==='SIGNED_IN'||event==='TOKEN_REFRESHED') && session?.user){
    // Do not await database calls in Supabase auth callbacks.
    void enterBuilder(session);
  }
});
void boot();
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
})();