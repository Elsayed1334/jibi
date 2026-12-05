/* جيبي — متتبع المصروف اليومي */
'use strict';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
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
  $('#monthNav').hidden=(b.dataset.v==='view-home');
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
    '<button class="tx-del" title="حذف">🗑</button>';
  el.querySelector('.tx-mid').onclick=()=>openEdit(t);
  el.querySelector('.tx-amt').onclick=()=>openEdit(t);
  el.querySelector('.tx-del').onclick=()=>{
    if(!confirm('حذف هذه العملية؟'))return;
    txs=txs.filter(x=>x.id!==t.id);save('jibi_tx',txs);render();toast('تم الحذف');
  };
  return el;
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
  $('#sheetBg').hidden=false;
  setTimeout(()=>$('#amt').focus(),80);
};
function openEdit(t){
  editId=t.id;
  $('.sheet-title').textContent='تعديل العملية';
  $('#saveTx').textContent='حفظ التعديل';
  $('#amt').value=t.amount;$('#note').value=t.note||'';$('#txDate').value=t.date;
  selCat=t.cat;renderCatGrid();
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
    if(t){t.amount=Math.round(amt*100)/100;t.cat=selCat;t.note=$('#note').value.trim();t.date=date}
    editId=null;toast('حُفظ التعديل ✓');
  }else{
    txs.push({id:Date.now()+''+Math.floor(Math.random()*1e4),amount:Math.round(amt*100)/100,cat:selCat,note:$('#note').value.trim(),date,ts:Date.now()});
    toast('تم التسجيل ✓');
  }
  save('jibi_tx',txs);
  $('#sheetBg').hidden=true;render();
};
$('#addCat').onclick=()=>{
  const nm=$('#newCatName').value.trim();
  if(!nm)return;
  const em=['💰','🎁','📚','✈️','🐈','☕','👕','⚽','🎓','🕌'][cats.length%10];
  const c={id:'c'+Date.now(),nm,ic:em,cl:'#eef3f0'};
  cats.push(c);save('jibi_cats',cats);
  selCat=c.id;renderCatGrid();$('#newCatName').value='';toast('أُضيفت الفئة');
};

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

/* PWA */
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');

render();
