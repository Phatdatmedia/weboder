(()=>{'use strict';const modal=document.getElementById('startModal');const close=document.getElementById('closeStart');const open=()=>{modal.hidden=false;document.body.classList.add('modal-open');close.focus()};const shut=()=>{modal.hidden=true;document.body.classList.remove('modal-open')};document.querySelectorAll('[data-open-start]').forEach(b=>b.addEventListener('click',open));close.addEventListener('click',shut);modal.addEventListener('click',e=>{if(e.target===modal)shut()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)shut()});document.getElementById('mobileMenu').addEventListener('click',()=>document.getElementById('navLinks').classList.toggle('open'));const urgentForm=document.getElementById('urgentForm');
const status=document.getElementById('urgentStatus');
const submit=urgentForm.querySelector('[type="submit"]');
const SUPABASE_URL='https://npsylbxggliczhtnzzgl.supabase.co';
const SUPABASE_ANON_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wc3lsYnhnZ2xpY3podG56emdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4OTg0NTcsImV4cCI6MjA5ODQ3NDQ1N30.sSe3zD5A2EjOnwTmGLAifzPGOn0xQwMSYTqXbAKZrig';
urgentForm.elements.name.minLength=2;
urgentForm.elements.description.minLength=10;
urgentForm.addEventListener('input',e=>{if(typeof e.target.setCustomValidity==='function')e.target.setCustomValidity('')});
urgentForm.addEventListener('submit',async e=>{
 e.preventDefault();
 if(submit.disabled)return;
 status.textContent='';
 const nameField=urgentForm.elements.name,descriptionField=urgentForm.elements.description;
 nameField.setCustomValidity(nameField.value.trim().length<2?'Vui lòng nhập họ tên ít nhất 2 ký tự.':'');
 descriptionField.setCustomValidity(descriptionField.value.trim().length<10?'Vui lòng mô tả yêu cầu ít nhất 10 ký tự.':'');
 if(!urgentForm.reportValidity())return;
 if(location.protocol==='file:'){
  status.textContent='Vui lòng mở website bằng Live Server hoặc http://localhost, không mở trực tiếp file HTML.';return;
 }
 const d=new FormData(urgentForm);
 const payload={service:document.querySelector('input[name="urgentType"]:checked').value,
  customer_name:String(d.get('name')||'').trim(),phone:String(d.get('phone')||'').trim(),
  description:String(d.get('description')||'').trim(),website:String(d.get('website')||'')};
 if(!payload.customer_name||!payload.phone||!payload.description)return;
 submit.disabled=true;status.textContent='Đang gửi yêu cầu...';status.setAttribute('role','status');
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  let response;
  try{response=await fetch(SUPABASE_URL+'/functions/v1/submit-urgent-request',{
   method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY},
   body:JSON.stringify(payload),signal:controller.signal
  });}finally{clearTimeout(timer)}
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.ok){
   const gatewayError=response.status===404?'Chưa triển khai chức năng tiếp nhận Hỏa tốc trên Supabase.':
    response.status===401?'Endpoint Hỏa tốc đang yêu cầu xác thực. Cần triển khai cấu hình verify_jwt=false.':
    response.status===403?'Địa chỉ website hiện tại chưa được backend cho phép.':'';
   throw new Error(gatewayError||result.error||result.message||'Không thể tiếp nhận yêu cầu lúc này.');
  }
  if(typeof result.code!=='string'||!result.code.trim())throw new Error('Backend chưa trả mã tiếp nhận. Vui lòng liên hệ hỗ trợ để kiểm tra trước khi gửi lại.');
  status.textContent='Đã tiếp nhận yêu cầu '+result.code+'. Chúng tôi sẽ liên hệ theo số điện thoại đã cung cấp.';
  urgentForm.reset();
 }catch(err){status.textContent='Chưa gửi được yêu cầu: '+(err.name==='AbortError'?'Chưa xác định được kết quả vì kết nối quá thời gian. Vui lòng liên hệ hỗ trợ trước khi gửi lại.':err instanceof TypeError?'Không kết nối được máy chủ. Kiểm tra mạng; nếu dùng localhost, backend cần cho phép đúng địa chỉ và cổng đang mở.':err.message);}
 finally{submit.disabled=false}
});
})();