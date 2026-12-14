/* جيبي — واجهة كشف البنك (تشتغل فوق app.js) */
'use strict';
(function(){
  const $ = s => document.querySelector(s);
  const st = { file:null, parsed:null, overrides: load('jibi_cat_rules', {}) };

  function openView(){
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const v = $('#view-statement'); if (v) v.classList.add('active');
    document.querySelectorAll('.bn-btn').forEach(b => b.classList.remove('active'));
    const mn = $('#monthNav'); if (mn) mn.hidden = true;
    window.scrollTo(0,0);
  }
  window.__openStmt = openView;

  function setStatus(msg, kind){
    const el = $('#stmtStatus'); if (!el) return;
    el.hidden = !msg; el.textContent = msg || '';
    el.className = 'stmt-status' + (kind ? ' ' + kind : '');
  }

  function money(n){ return S.fmtN(n) + ' ر.س'; }

  function catOptions(sel){
    return (typeof cats !== 'undefined' ? cats : []).map(c =>
      '<option value="'+c.id+'"'+(c.id===sel?' selected':'')+'>'+c.ic+' '+c.nm+'</option>').join('');
  }

  function renderReview(){
    const box = $('#stmtReview'), list = $('#stmtList');
    if (!st.parsed || !st.parsed.length){ box.hidden = true; return; }
    box.hidden = false;
    $('#stmtCount').textContent = S.fmtN(st.parsed.length) + ' حركة';
    const outSum = st.parsed.filter(t=>t.kind==='out').reduce((s,t)=>s+t.amount,0);
    $('#stmtSum').textContent = 'مصروف: ' + money(outSum);
    list.innerHTML = st.parsed.map((t,i) =>
      '<div class="srow" data-i="'+i+'">'+
        '<div class="srow-top"><span class="srow-date">'+S.fmtN(t.date.slice(8))+'/'+S.fmtN(t.date.slice(5,7))+'</span>'+
        '<span class="srow-desc" title="'+esc(t.desc)+'">'+esc(t.desc||'—')+'</span>'+
        '<span class="srow-amt '+(t.kind==='in'?'in':'')+'">'+(t.kind==='in'?'+':'')+S.fmtN(t.amount)+'</span></div>'+
        '<div class="srow-bot"><select class="scat" data-i="'+i+'">'+catOptions(t.cat)+'</select>'+
        '<button class="sbulk" data-i="'+i+'" title="طبّق نفس الفئة على كل حركات نفس المتجر">طبّق على نفس المتجر</button></div>'+
      '</div>').join('');
    list.querySelectorAll('select.scat').forEach(sl => {
      sl.onchange = () => {
        const i = +sl.dataset.i; st.parsed[i].cat = sl.value;
        const mk = S.merchantKey(st.parsed[i].desc);
        if (mk){ st.overrides[mk] = sl.value; save('jibi_cat_rules', st.overrides); }
        renderStory();
      };
    });
    list.querySelectorAll('button.sbulk').forEach(b => {
      b.onclick = () => {
        const i = +b.dataset.i, mk = S.merchantKey(st.parsed[i].desc), c = st.parsed[i].cat;
        st.parsed.forEach(t => { if (S.merchantKey(t.desc) === mk) t.cat = c; });
        st.overrides[mk] = c; save('jibi_cat_rules', st.overrides);
        renderReview(); renderStory();
        toast('اتطبقت على كل حركات «' + S.brandName(st.parsed[i].desc) + '»');
      };
    });
  }

  function renderStory(){
    if (!st.parsed || !st.parsed.length) return;
    const res = S.buildStory(st.parsed, typeof cats !== 'undefined' ? cats : []);
    $('#stmtStory').hidden = false;
    $('#storyTitle').textContent = 'قصة ' + res.label;
    $('#storyBody').innerHTML = res.paras.map(p => '<p>'+esc(p)+'</p>').join('');
    const a = res.stats;
    const bars = a.byCat.slice(0,6).map(c =>
      '<div class="sbar"><div class="sbar-lbl">'+c.ic+' '+esc(c.nm)+'<span>'+S.fmtN(c.pct)+'٪</span></div>'+
      '<div class="sbar-tr"><i style="width:'+Math.min(100,c.pct)+'%"></i></div>'+
      '<div class="sbar-amt">'+money(c.amt)+'</div></div>').join('');
    $('#storyBars').innerHTML = bars;
    const subs = a.subs;
    $('#storySubs').innerHTML = subs.length
      ? '<div class="subs-h">اشتراكات بتتكرر كل شهر</div>' + subs.map(s =>
          '<div class="sub-row"><span>'+esc(S.brandName(s.nm))+'</span><span>'+money(s.monthly)+' / شهر</span></div>').join('') +
        '<div class="subs-total">مجموعها ' + money(res.subsTotal) + ' في الشهر — ' + money(res.subsTotal*12) + ' في السنة</div>'
      : '<div class="subs-h">مفيش اشتراكات متكررة واضحة</div>';
  }

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  async function handleFile(file, password){
    if (!file) return;
    st.file = file;
    setStatus('بقرأ الملف…', 'busy');
    let res;
    try { res = await S.parseFile(file, password); }
    catch(e){ setStatus('حصل خطأ غير متوقع: ' + (e && e.message || e), 'err'); return; }
    if (!res.ok){
      $('#stmtPass').hidden = res.reason !== 'password';
      setStatus(res.msg, 'err');
      $('#stmtReview').hidden = true; $('#stmtStory').hidden = true;
      return;
    }
    $('#stmtPass').hidden = true;
    st.parsed = res.txs.map(t => Object.assign({}, t, {cat: S.guessCat(t.desc, st.overrides)}));
    setStatus('قريت ' + S.fmtN(st.parsed.length) + ' حركة من الملف ✓ — راجع التصنيف تحت، وعدّل أي حاجة غلط.', 'ok');
    renderReview(); renderStory();
  }

  function bind(){
    const pick = $('#stmtPick'), input = $('#stmtFile');
    if (!pick || !input) return;
    pick.onclick = () => input.click();
    const op = $('#openStmt'); if (op) op.onclick = openView;
    input.onchange = () => { const f = input.files && input.files[0]; if (f) handleFile(f); };
    $('#stmtPassBtn').onclick = () => {
      const pw = $('#stmtPassVal').value;
      if (!pw) { toast('اكتب كلمة السر'); return; }
      handleFile(st.file, pw);
    };
    $('#stmtAdd').onclick = () => {
      if (!st.parsed || !st.parsed.length) return;
      let added = 0, skipped = 0;
      const existing = new Set((typeof txs !== 'undefined' ? txs : []).map(t => t.date+'|'+Math.round(t.amount*100)+'|'+(t.note||'').slice(0,12)));
      st.parsed.forEach(t => {
        const key = t.date+'|'+Math.round(t.amount*100)+'|'+(t.desc||'').slice(0,12);
        if (existing.has(key)) { skipped++; return; }
        existing.add(key);
        txs.push({ id: Date.now()+''+Math.floor(Math.random()*1e4)+added, amount: Math.round(t.amount*100)/100,
                   cat: t.cat, note: (t.desc||'').slice(0,60), date: t.date, ts: Date.now() });
        added++;
      });
      save('jibi_tx', txs);
      if (typeof render === 'function') render();
      toast('أضفت ' + S.fmtN(added) + ' عملية' + (skipped ? ' — ' + S.fmtN(skipped) + ' كانت موجودة قبل كده' : ''));
      setStatus('العمليات بقت في تقاريرك. تقدر ترجع للرئيسية وتشوف الشهر.', 'ok');
    };
    const back = $('#stmtBack');
    if (back) back.onclick = () => {
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      $('#view-home').classList.add('active');
      document.querySelectorAll('.bn-btn').forEach((b,i) => b.classList.toggle('active', i===0));
    };
  }
  document.addEventListener('DOMContentLoaded', bind);
  if (document.readyState !== 'loading') bind();
})();
