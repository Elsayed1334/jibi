/* جيبي — متتبع المصروف اليومي */
'use strict';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){toast('مساحة التخزين امتلأت — امسح فواتير قديمة')}};
const AR='٠١٢٣٤٥٦٧٨٩';
const arNum=n=>String(n).replace(/[0-9]/g,d=>AR[+d]);
const fmt=n=>{
  const r=Math.round(n*100)/100;
  const s=(Number.isInteger(r)?String(r):r.toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
  return arNum(s);
};
const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const pad=n=>String(n).padStart(2,'0');
const dateStr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const todayStr=()=>dateStr(new Date());

/* البيانات */
const DEF_CATS=[
  {id:'food',nm:'أكل وشرب',ic:'🍽️',cl:'#fde8d8'},
  {id:'transport',nm:'مواصلات',ic:'🚗',cl:'#dbeafe'},
  {id:'home',nm:'البيت',ic:'🏠',cl:'#e0e7ff'},
  {id:'shop',nm:'تسوق',ic:'🛒',cl:'#fce7f3'},
  {id:'bills',nm:'فواتير',ic:'🧾',cl:'#fef3c7'},
  {id:'health',nm:'صحة',ic:'💊',cl:'#fee2e2'},
  {id:'fun',nm:'ترفيه',ic:'🎮',cl:'#ede9fe'},
  {id:'other',nm:'أخرى',ic:'📌',cl:'#e5e7eb'}
];
let cats=load('jibi_cats',null)||DEF_CATS.slice();
if(!load('jibi_cats',null))save('jibi_cats',cats);
let txs=load('jibi_tx',[]);
let budgets=load('jibi_budget',{overall:0,perCat:{}});
let viewYear,viewMonth; // شهر العرض
const now=new Date();viewYear=now.getFullYear();viewMonth=now.getMonth();
let selCat=cats[0].id;
let editId=null;

const catById=id=>cats.find(c=>c.id===id)||cats[cats.length-1];
const monthKey=()=>viewYear+'-'+pad(viewMonth+1);
const monthTx=()=>txs.filter(t=>t.date.startsWith(monthKey()));
const sum=a=>a.reduce((s,t)=>s+t.amount,0);

function toast(msg){
  const t=$('#toast');t.textContent=msg;t.hidden=false;
  clearTimeout(t._h);t._h=setTimeout(()=>t.hidden=true,1800);
}

/* التنقل بين الشاشات */
$$('.bn-btn').forEach(b=>b.onclick=()=>{
  $$('.bn-btn').forEach(x=>x.classList.toggle('active',x===b));
  $$('.view').forEach(v=>v.classList.remove('active'));
  $('#'+b.dataset.v).classList.add('active');
  $('#monthNav').hidden=!['view-tx','view-stats','view-budget'].includes(b.dataset.v);
  render();
});

/* الشهر */
function renderMonthNav(){
  $('#monthLabel').textContent=MONTHS[viewMonth]+' '+arNum(viewYear);
}
$('#prevMonth').onclick=()=>{viewMonth--;if(viewMonth<0){viewMonth=11;viewYear--}render()};
$('#nextMonth').onclick=()=>{viewMonth++;if(viewMonth>11){viewMonth=0;viewYear++}render()};

/* عرض عملية */
function txRow(t,withDate){
  const c=catById(t.cat);
  const el=document.createElement('div');el.className='tx';
  const dt=t.date===todayStr()?'اليوم':arNum(t.date.split('-').reverse().slice(0,2).join('/'));
  el.innerHTML='<div class="tx-ic" style="background:'+c.cl+'">'+c.ic+'</div>'+
    '<div class="tx-mid"><div class="tx-cat">'+esc(c.nm)+'</div>'+
    (t.note?'<div class="tx-note">'+esc(t.note)+'</div>':'')+
    '<div class="tx-date">'+dt+'</div></div>'+
    '<div class="tx-amt">'+fmt(t.amount)+'</div>'+
    (t.receipt?'<button class="tx-rcpt" title="عرض الفاتورة">🧾</button>':'')+
    '<button class="tx-del" title="حذف">🗑</button>';
  const rb=el.querySelector('.tx-rcpt');
  if(rb)rb.onclick=()=>{$('#rcptImg').src=t.receipt;$('#rcptViewer').hidden=false};
  el.querySelector('.tx-mid').onclick=()=>openEdit(t);
  el.querySelector('.tx-amt').onclick=()=>openEdit(t);
  el.querySelector('.tx-del').onclick=()=>{
    if(!confirm('حذف هذه العملية؟'))return;
    txs=txs.filter(x=>x.id!==t.id);save('jibi_tx',txs);render();toast('تم الحذف');
  };
  return el;
}
/* صورة الفاتورة */
let pendingReceipt='';
function compressImage(file,cb){
  const rd=new FileReader();
  rd.onload=()=>{const img=new Image();
    img.onload=()=>{const MAX=1200,sc=Math.min(1,MAX/Math.max(img.width,img.height));
      const cv=document.createElement('canvas');
      cv.width=Math.round(img.width*sc);cv.height=Math.round(img.height*sc);
      cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
      cb(cv.toDataURL('image/jpeg',0.72))};
    img.src=rd.result};
  rd.readAsDataURL(file);
}
function esc(s){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}

/* العرض */
function render(){
  renderMonthNav();
  const today=todayStr();
  const todaySum=sum(txs.filter(t=>t.date===today));
  const mTx=monthTx();
  const mSum=sum(mTx);
  $('#todayTotal').textContent=fmt(todaySum);
  $('#monthTotal').textContent='مجموع '+MONTHS[viewMonth]+': '+fmt(mSum)+' ر.س';
  // آخر العمليات
  const recent=[...txs].sort((a,b)=>b.ts-a.ts).slice(0,6);
  const rl=$('#recentList');rl.innerHTML='';
  rl.append(...(recent.length?recent.map(t=>txRow(t)):[emptyEl('لا توجد عمليات بعد. سجّل أول مصروف!')]));
  // كل العمليات مجمعة باليوم
  $('#txMonthTotal').textContent=fmt(mSum);
  $('#txMonthCount').textContent=arNum(mTx.length)+' عملية';
  const tl=$('#txList');tl.innerHTML='';
  if(!mTx.length){tl.append(emptyEl('لا توجد عمليات في هذا الشهر'))}
  else{
    const byDay={};
    [...mTx].sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts).forEach(t=>{(byDay[t.date]=byDay[t.date]||[]).push(t)});
    Object.keys(byDay).sort().reverse().forEach(d=>{
      const h=document.createElement('div');h.className='day-head';
      const lbl=d===today?'اليوم':arNum(d.split('-').reverse().slice(0,2).join('/'));
      h.innerHTML='<span>'+lbl+'</span><span>'+fmt(sum(byDay[d]))+' ر.س</span>';
      tl.append(h);
      byDay[d].forEach(t=>tl.append(txRow(t)));
    });
  }
  // التقارير
  const bars=$('#catBars');bars.innerHTML='';
  const byCat={};
  mTx.forEach(t=>{byCat[t.cat]=(byCat[t.cat]||0)+t.amount});
  const entries=Object.entries(byCat).sort((a,b)=>b[1]-a[1]);
  if(!entries.length)bars.append(emptyEl('لا توجد بيانات هذا الشهر'));
  const max=entries.length?entries[0][1]:1;
  entries.forEach(([cid,v])=>{
    const c=catById(cid);
    const row=document.createElement('div');row.className='bar-row';
    row.innerHTML='<div class="bar-top"><span>'+c.ic+' '+esc(c.nm)+'</span><span>'+fmt(v)+' ر.س ('+arNum(Math.round(v/mSum*100))+'٪)</span></div>'+
      '<div class="bar-track"><div class="bar-fill" style="width:'+(v/max*100)+'%;background:'+(c.cl==='#e5e7eb'?'#9ca3af':c.cl).replace('#f','#3').replace('#e','#2')+';background:var(--grn)"></div></div>';
    bars.append(row);
  });
  const top=$('#topTx');top.innerHTML='';
  const topArr=[...mTx].sort((a,b)=>b.amount-a.amount).slice(0,5);
  top.append(...(topArr.length?topArr.map(t=>txRow(t)):[emptyEl('لا توجد عمليات')]));
  // الميزانية
  $('#overallBudget').value=budgets.overall||'';
  renderOverallProgress(mSum);
  renderCatBudgets(mTx);
  // فواتيري
  renderInvoices();
}
function emptyEl(msg){const d=document.createElement('div');d.className='empty';d.textContent=msg;return d}

function renderOverallProgress(mSum){
  const w=$('#overallProgress');w.innerHTML='';
  if(!budgets.overall)return;
  const pct=Math.min(100,Math.round(mSum/budgets.overall*100));
  const over=mSum>budgets.overall;
  w.innerHTML='<div class="bp-top"><span>صرفت '+fmt(mSum)+' من '+fmt(budgets.overall)+'</span><span>'+arNum(Math.round(mSum/budgets.overall*100))+'٪</span></div>'+
    '<div class="bp-track"><div class="bp-fill'+(over?' over':'')+'" style="width:'+pct+'%;background:var(--grn)"></div></div>'+
    (over?'<div style="color:var(--red);font-size:.82rem;margin-top:4px">تجاوزت الميزانية بـ '+fmt(mSum-budgets.overall)+' ر.س</div>':
     '<div style="color:var(--mut);font-size:.82rem;margin-top:4px">متبقٍ '+fmt(budgets.overall-mSum)+' ر.س</div>');
}
function renderCatBudgets(mTx){
  const w=$('#catBudgetList');w.innerHTML='';
  const sel=$('#budgetCat');sel.innerHTML='';
  cats.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.ic+' '+c.nm;sel.append(o)});
  Object.keys(budgets.perCat).forEach(cid=>{
    const c=catById(cid),b=budgets.perCat[cid];
    const spent=sum(mTx.filter(t=>t.cat===cid));
    const pct=Math.min(100,Math.round(spent/b*100));
    const over=spent>b;
    const d=document.createElement('div');d.className='budget-item';
    d.innerHTML='<div class="bi-top"><span>'+c.ic+' '+esc(c.nm)+' — '+fmt(spent)+' / '+fmt(b)+'</span><button class="bi-del">حذف</button></div>'+
      '<div class="bp-track"><div class="bp-fill'+(over?' over':'')+'" style="width:'+pct+'%;background:var(--grn)"></div></div>';
    d.querySelector('.bi-del').onclick=()=>{delete budgets.perCat[cid];save('jibi_budget',budgets);render()};
    w.append(d);
  });
  if(!Object.keys(budgets.perCat).length)w.append(emptyEl('لا توجد ميزانيات فئات'));
}

/* نافذة الإضافة */
function renderCatGrid(){
  const g=$('#catGrid');g.innerHTML='';
  cats.forEach(c=>{
    const d=document.createElement('div');
    d.className='cat-chip'+(c.id===selCat?' sel':'');
    d.innerHTML='<span class="ci">'+c.ic+'</span>'+esc(c.nm);
    d.onclick=()=>{selCat=c.id;renderCatGrid()};
    g.append(d);
  });
}
$('#openAdd').onclick=()=>{
  editId=null;
  $('.sheet-title').textContent='مصروف جديد';
  $('#saveTx').textContent='حفظ';
  $('#amt').value='';$('#note').value='';$('#txDate').value=todayStr();
  selCat=cats[0].id;renderCatGrid();
  pendingReceipt='';$('#receiptPreview').innerHTML='';$('#receiptCam').value='';$('#receiptGal').value='';
  $('#sheetBg').hidden=false;
  setTimeout(()=>$('#amt').focus(),80);
};
function openEdit(t){
  editId=t.id;
  $('.sheet-title').textContent='تعديل العملية';
  $('#saveTx').textContent='حفظ التعديل';
  $('#amt').value=t.amount;$('#note').value=t.note||'';$('#txDate').value=t.date;
  selCat=t.cat;renderCatGrid();
  pendingReceipt=t.receipt||'';$('#receiptCam').value='';$('#receiptGal').value='';
  renderReceiptPreview();
  $('#sheetBg').hidden=false;
  setTimeout(()=>$('#amt').focus(),80);
}
$('#cancelAdd').onclick=()=>$('#sheetBg').hidden=true;
$('#sheetBg').addEventListener('click',e=>{if(e.target.id==='sheetBg')$('#sheetBg').hidden=true});
$('#saveTx').onclick=()=>{
  const amt=parseFloat($('#amt').value);
  if(!amt||amt<=0){toast('أدخل مبلغًا صحيحًا');return}
  const date=$('#txDate').value||todayStr();
  if(editId){
    const t=txs.find(x=>x.id===editId);
    if(t){t.amount=Math.round(amt*100)/100;t.cat=selCat;t.note=$('#note').value.trim();t.date=date;if(pendingReceipt)t.receipt=pendingReceipt;else delete t.receipt}
    editId=null;toast('حُفظ التعديل ✓');
  }else{
    const tx={id:Date.now()+''+Math.floor(Math.random()*1e4),amount:Math.round(amt*100)/100,cat:selCat,note:$('#note').value.trim(),date,ts:Date.now()};if(pendingReceipt)tx.receipt=pendingReceipt;txs.push(tx);
    toast('تم التسجيل ✓');
  }
  save('jibi_tx',txs);
  $('#sheetBg').hidden=true;render();
};
let lastCatAdd=0;
function addCatGo(){
  if(Date.now()-lastCatAdd<500)return;
  const nm=$('#newCatName').value.trim();
  if(!nm){toast('اكتب اسم الفئة الأول في الخانة اللي جنب الزرار');return}
  lastCatAdd=Date.now();
  const em=['💰','🎁','📚','✈️','🐈','☕','👕','⚽','🎓','🕌'][cats.length%10];
  const c={id:'c'+Date.now(),nm,ic:em,cl:'#eef3f0'};
  cats.push(c);save('jibi_cats',cats);
  selCat=c.id;renderCatGrid();$('#newCatName').value='';toast('أُضيفت الفئة ✓');
}
$('#addCat').onclick=addCatGo;
/* على الموبايل أول ضغطة بتقفل الكيبورد وبتبلع الكليك — touchend بيضمن التنفيذ من أول ضغطة */
$('#addCat').addEventListener('touchend',e=>{e.preventDefault();addCatGo()},{passive:false});
$('#newCatName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addCatGo()}});

/* الميزانية */
$('#saveBudget').onclick=()=>{
  budgets.overall=parseFloat($('#overallBudget').value)||0;
  save('jibi_budget',budgets);render();toast('حُفظت الميزانية');
};
$('#saveCatBudget').onclick=()=>{
  const amt=parseFloat($('#catBudgetAmt').value);
  if(!amt||amt<=0){toast('أدخل مبلغًا صحيحًا');return}
  budgets.perCat[$('#budgetCat').value]=Math.round(amt*100)/100;
  save('jibi_budget',budgets);$('#catBudgetAmt').value='';render();toast('حُفظت ميزانية الفئة');
};

/* ===== فواتيري ===== */
let invoices=load('jibi_invoices',[]);
let invCounter=load('jibi_inv_no',1);
let editInv=null; // فاتورة قيد التحرير
let showInvId=null;

const VAT=0.15;
const invSubtotal=inv=>inv.items.reduce((s,i)=>s+i.q*i.p,0);
const invVatAmt=inv=>inv.vat?invSubtotal(inv)*VAT:0;
const invGrand=inv=>invSubtotal(inv)+invVatAmt(inv);

function switchView(id){
  $$('.view').forEach(v=>v.classList.remove('active'));
  $('#'+id).classList.add('active');
}

function renderInvoices(){
  const w=$('#invList');w.innerHTML='';
  if(!invoices.length){w.append(emptyEl('لا توجد فواتير بعد. أنشئ أول فاتورة!'));return}
  [...invoices].sort((a,b)=>b.ts-a.ts).forEach(inv=>{
    const d=document.createElement('div');d.className='tx';
    const dt=inv.date===todayStr()?'اليوم':arNum(inv.date.split('-').reverse().slice(0,2).join('/'));
    d.innerHTML='<div class="tx-ic" style="background:#fef3c7">🧾</div>'+
      '<div class="tx-mid"><div class="tx-cat">فاتورة '+arNum(inv.no)+'</div>'+
      (inv.customer?'<div class="tx-note">'+esc(inv.customer)+'</div>':'')+
      '<div class="tx-date">'+dt+'</div></div>'+
      '<div class="tx-amt">'+fmt(invGrand(inv))+'</div>';
    d.querySelector('.tx-mid').onclick=()=>openInvShow(inv.id);
    d.querySelector('.tx-amt').onclick=()=>openInvShow(inv.id);
    w.append(d);
  });
}

function itemRow(it){
  const r=document.createElement('div');r.className='item-row';
  r.innerHTML='<input type="text" class="i-d" maxlength="50" placeholder="البند" value="'+esc(it?it.d:'')+'">'+
    '<input type="number" class="i-q" min="0" step="1" placeholder="الكمية" value="'+(it?it.q:'')+'">'+
    '<input type="number" class="i-p" min="0" step="0.01" placeholder="السعر" value="'+(it?it.p:'')+'">'+
    '<button class="item-del" title="حذف البند">✕</button>';
  r.querySelector('.item-del').onclick=()=>{r.remove();updInvTotal()};
  r.querySelectorAll('input').forEach(i=>i.oninput=updInvTotal);
  return r;
}
function updInvTotal(){
  const items=readItems();
  const sub=items.reduce((s,i)=>s+i.q*i.p,0);
  const v=$('#invVat').checked?sub*VAT:0;
  $('#invTotal').innerHTML='الإجمالي: '+fmt(sub+v)+' ر.س'+(v?' <span style="font-weight:400;color:var(--mut);font-size:.8rem">(شامل ضريبة '+fmt(v)+')</span>':'');
}
function readItems(){
  return $$('#invItems .item-row').map(r=>({
    d:r.querySelector('.i-d').value.trim(),
    q:parseFloat(r.querySelector('.i-q').value)||0,
    p:parseFloat(r.querySelector('.i-p').value)||0
  })).filter(i=>i.d&&i.q>0);
}

$('#newInvoice').onclick=()=>{
  editInv=null;
  $('#invTitle').textContent='فاتورة جديدة';
  $('#invCustomer').value='';$('#invDate').value=todayStr();$('#invVat').checked=false;
  $('#invItems').innerHTML='';$('#invItems').append(itemRow());
  updInvTotal();
  switchView('view-invedit');
};
$('#addItem').onclick=()=>$('#invItems').append(itemRow());
$('#invVat').onchange=updInvTotal;
$('#invBack').onclick=$('#invCancel').onclick=()=>switchView('view-invoices');

$('#invSave').onclick=()=>{
  const items=readItems();
  if(!items.length){toast('أضف بندًا واحدًا على الأقل');return}
  const data={customer:$('#invCustomer').value.trim(),date:$('#invDate').value||todayStr(),items,vat:$('#invVat').checked};
  if(editInv){
    const inv=invoices.find(x=>x.id===editInv);
    if(inv)Object.assign(inv,data);
    toast('حُفظت الفاتورة ✓');
  }else{
    invoices.push({id:Date.now()+''+Math.floor(Math.random()*1e4),no:invCounter++,ts:Date.now(),...data});
    save('jibi_inv_no',invCounter);
    toast('أُنشئت الفاتورة ✓');
  }
  save('jibi_invoices',invoices);
  editInv=null;
  switchView('view-invoices');render();
};

function openInvShow(id){
  const inv=invoices.find(x=>x.id===id);if(!inv)return;
  showInvId=id;
  const c=$('#invShowCard');
  let h='<div class="inv-show-title">فاتورة رقم '+arNum(inv.no)+'</div>'+
    '<div class="inv-show-meta">'+arNum(inv.date.split('-').reverse().join('/'))+(inv.customer?' — '+esc(inv.customer):'')+'</div>';
  inv.items.forEach(i=>{
    h+='<div class="inv-line"><span>'+esc(i.d)+' × '+arNum(i.q)+'</span><span>'+fmt(i.q*i.p)+'</span></div>';
  });
  h+='<div class="inv-line"><span>الإجمالي قبل الضريبة</span><span>'+fmt(invSubtotal(inv))+'</span></div>';
  if(inv.vat)h+='<div class="inv-line"><span>ضريبة القيمة المضافة 15%</span><span>'+fmt(invVatAmt(inv))+'</span></div>';
  h+='<div class="inv-grand"><span>المستحق</span><span>'+fmt(invGrand(inv))+' ر.س</span></div>';
  c.innerHTML=h;
  switchView('view-invshow');
}
$('#invShowBack').onclick=()=>switchView('view-invoices');
$('#invDel').onclick=()=>{
  if(!confirm('حذف هذه الفاتورة؟'))return;
  invoices=invoices.filter(x=>x.id!==showInvId);
  save('jibi_invoices',invoices);
  switchView('view-invoices');render();toast('حُذفت الفاتورة');
};
$('#invCopy').onclick=()=>{
  const inv=invoices.find(x=>x.id===showInvId);if(!inv)return;
  let t='فاتورة رقم '+inv.no+'\nالتاريخ: '+inv.date+(inv.customer?'\nالعميل: '+inv.customer:'')+'\n\n';
  inv.items.forEach(i=>{t+=i.d+' × '+i.q+' = '+(Math.round(i.q*i.p*100)/100)+' ر.س\n'});
  t+='\nالإجمالي: '+(Math.round(invSubtotal(inv)*100)/100)+' ر.س';
  if(inv.vat)t+='\nضريبة القيمة المضافة 15%: '+(Math.round(invVatAmt(inv)*100)/100)+' ر.س\nالمستحق: '+(Math.round(invGrand(inv)*100)/100)+' ر.س';
  (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('نُسخ نص الفاتورة ✓')).catch(()=>{prompt('انسخ النص:',t)});
};

/* PWA */
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');

render();

/* أحداث الفاتورة */
$('#pickCam').onclick=()=>$('#receiptCam').click();
$('#pickGal').onclick=()=>$('#receiptGal').click();
function renderReceiptPreview(){
  $('#receiptPreview').innerHTML=pendingReceipt?'<img src="'+pendingReceipt+'" class="rcpt-thumb"><button type="button" class="btn ghost" id="ocrBtn" style="margin-top:6px">🔍 اقرأ المبلغ من الصورة</button>':'';
  const b=$('#ocrBtn');if(b)b.onclick=readAmount;
}
function onReceiptPicked(e){
  const f=e.target.files&&e.target.files[0];if(!f)return;
  compressImage(f,url=>{pendingReceipt=url;renderReceiptPreview()});
}
$('#receiptCam').addEventListener('change',onReceiptPicked);
$('#receiptGal').addEventListener('change',onReceiptPicked);
$('#receiptPreview').addEventListener('click',()=>{
  if(!pendingReceipt)return;
  if(confirm('إزالة صورة الفاتورة؟')){pendingReceipt='';$('#receiptPreview').innerHTML='';$('#receiptCam').value='';$('#receiptGal').value=''}
});
$('#rcptClose').onclick=()=>{$('#rcptViewer').hidden=true;$('#rcptImg').src=''};

/* ---------- OCR: قراءة المبلغ من الفاتورة ---------- */
let tessLoad=null;
function loadTesseract(){
  if(window.Tesseract)return Promise.resolve();
  if(tessLoad)return tessLoad;
  tessLoad=new Promise((res,rej)=>{
    const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.onload=res;s.onerror=()=>{tessLoad=null;rej(new Error('cdn'))};
    document.head.appendChild(s);
  });
  return tessLoad;
}
function arDigits(s){return s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\u066B/g,'.').replace(/\u066C/g,',')}
function extractAmount(text){
  const t=arDigits(text);
  const kw=/(اجمالي|الاجمالي|المجموع|الإجمالي|صافي|المطلوب|total|net|amount)/i;
  const decRe=/\d{1,6}[.,]\d{1,2}/g;
  // كل الأرقام العشرية في النص
  const dec=[...t.matchAll(decRe)].map(m=>parseFloat(m[0].replace(',','.'))).filter(v=>v>0&&v<100000);
  // ١) سطر فيه كلمة مجموع: خذ منه المبلغ (عشري أولًا، وبعده صحيح — OCR بياكل النقطة أحيانًا)
  let kwBest=null;
  for(const line of t.split('\n')){
    if(!kw.test(line))continue;
    const ds=[...line.matchAll(decRe)].map(m=>parseFloat(m[0].replace(',','.'))).filter(v=>v>0&&v<100000);
    if(ds.length){kwBest=Math.max(kwBest||0,Math.max(...ds));continue}
    const km=line.match(kw);
    const after=line.slice(km.index);
    const im=after.match(/(\d{3,})/);
    if(im){const raw=parseInt(im[1]);if(raw>0&&raw<10000000){const v=raw>=1000?raw/100:raw;if(v<100000)kwBest=Math.max(kwBest||0,v)}}
  }
  if(kwBest)return kwBest;
  // ٢) وإلا أكبر مبلغ عشري
  return dec.length?Math.max(...dec):null;
}
async function readAmount(){
  if(!pendingReceipt)return;
  const btn=$('#ocrBtn');btn.disabled=true;btn.innerHTML='<span class="spinner"></span>بقرأ الفاتورة...';
  try{
    await loadTesseract();
    const w=await Tesseract.createWorker('ara+eng');
    const {data:{text}}=await w.recognize(pendingReceipt);
    await w.terminate();
    const amt=extractAmount(text);
    if(amt){$('#amt').value=amt;toast('لقيت المبلغ: '+amt+' — راجعه قبل الحفظ ✓')}
    else toast('ماقدرتش ألاقي مبلغ واضح — اكتبه يدوي');
  }catch(e){
    toast('القراءة محتاجة إنترنت أول مرة — جرب تاني أو اكتب المبلغ');
  }
  btn.disabled=false;btn.textContent='🔍 اقرأ المبلغ من الصورة';
}
