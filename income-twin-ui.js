/* جيبي — واجهة «توأم الدخل» */
'use strict';
(function(){
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const AR = n => (typeof arNum === 'function' ? arNum(n) : String(n));
  const money = n => AR(Math.round(n).toLocaleString('en-US')) + ' ر.س';

  const state = {
    salary: 12000, expenses: 8000, decision: 'save',
    p: { car: Object.assign({}, TW.PARAMS.car), home: Object.assign({}, TW.PARAMS.home), save: Object.assign({}, TW.PARAMS.save) },
    a: { salaryGrowth: 0.03, inflation: 0.03, savingsReturn: 0.04 }
  };

  const MARKUP = `
    <div class="card">
      <div class="stmt-head">
        <button class="btn ghost sm" id="twBack">‹ رجوع</button>
        <div class="sec-title" style="margin:0">توأم الدخل</div>
      </div>
      <p class="stmt-hint">اكتب راتبك ومصاريفك، وغيّر قرار واحد بس، وشوف شكل فلوسك بعد ٥ و١٠ سنين. الحساب كله على جهازك، والافتراضات مكتوبة تحت الأرقام.</p>
      <div class="tw-grid">
        <label class="tw-f">الراتب الشهري (صافي)
          <input type="number" id="twSalary" inputmode="numeric" value="12000">
        </label>
        <label class="tw-f">مصاريفك الشهرية
          <input type="number" id="twExp" inputmode="numeric" value="8000">
        </label>
      </div>
      <div class="tw-sec">القرار اللي عايز تجربه</div>
      <div class="tw-chips" id="twChips"></div>
      <div id="twParams"></div>
      <div class="tw-sec">الافتراضات (تقدر تغيّرها)</div>
      <div class="tw-grid">
        <label class="tw-f">زيادة سنوية للراتب %
          <input type="number" id="twGrow" step="0.5" value="3">
        </label>
        <label class="tw-f">تضخم سنوي %
          <input type="number" id="twInfl" step="0.5" value="3">
        </label>
        <label class="tw-f">عائد الادخار السنوي %
          <input type="number" id="twRet" step="0.5" value="4">
        </label>
      </div>
      <div class="tw-note">دي توقعات مبنية على الأرقام اللي كتبتها والافتراضات اللي فوق، مش وعد ومش نصيحة مالية.</div>
    </div>
    <div class="card">
      <div class="sec-title" style="margin:0 0 8px">المقارنة</div>
      <div id="twOut"></div>
      <div class="tw-actions">
        <button class="btn" id="twShare">نزّل صورة للمشاركة</button>
        <button class="btn ghost" id="twAgain">جرّب قرار تاني</button>
      </div>
      <canvas id="twCanvas" width="1080" height="1350"></canvas>
    </div>`;

  function openView(){
    $$('.view').forEach(v => v.classList.remove('active'));
    const v = $('#view-twin'); if (v) v.classList.add('active');
    $$('.bn-btn').forEach(b => b.classList.remove('active'));
    const mn = $('#monthNav'); if (mn) mn.hidden = true;
    window.scrollTo(0,0);
    renderOut();
  }
  function backHome(){
    $$('.view').forEach(v => v.classList.remove('active'));
    const h = $('#view-home'); if (h) h.classList.add('active');
    $$('.bn-btn').forEach(b => b.classList.toggle('active', b.dataset.v === 'view-home'));
    const mn = $('#monthNav'); if (mn) mn.hidden = false;
    if (typeof render === 'function') render();
    window.scrollTo(0,0);
  }
  window.__openTwin = openView;

  const DEC = [
    {id:'save', nm:'أزوّد الادخار', ic:'💰'},
    {id:'car',  nm:'أشتري عربية', ic:'🚗'},
    {id:'home', nm:'أشتري سكن', ic:'🏠'},
    {id:'none', nm:'من غير تغيير', ic:'➖'}
  ];
  const PARAM_FIELDS = {
    save: [['extra','ادخار إضافي شهري']],
    car: [['down','دفعة أولى'],['monthly','قسط شهري'],['months','عدد الأقساط (شهر)'],['price','سعر العربية'],['running','مصاريف تشغيل شهري'],['transportNow','مواصلات بتدفعها دلوقتي']],
    home: [['down','دفعة أولى'],['monthly','قسط التمويل شهري'],['months','عدد الأقساط (شهر)'],['price','سعر السكن'],['maintenance','صيانة شهرية'],['rentNow','إيجار بتدفعه دلوقتي']]
  };

  function buildChips(){
    const box = $('#twChips'); box.innerHTML = '';
    DEC.forEach(d => {
      const b = document.createElement('button');
      b.className = 'tw-chip' + (state.decision === d.id ? ' on' : '');
      b.textContent = d.ic + ' ' + d.nm;
      b.onclick = () => { state.decision = d.id; buildChips(); buildParams(); renderOut(); };
      box.appendChild(b);
    });
  }
  function buildParams(){
    const box = $('#twParams'); box.innerHTML = '';
    const fields = PARAM_FIELDS[state.decision];
    if (!fields) return;
    const wrap = document.createElement('div'); wrap.className = 'tw-grid';
    fields.forEach(([k, lbl]) => {
      const l = document.createElement('label'); l.className = 'tw-f'; l.textContent = lbl;
      const i = document.createElement('input'); i.type = 'number'; i.inputMode = 'numeric';
      i.value = state.p[state.decision][k];
      i.oninput = () => { state.p[state.decision][k] = +i.value || 0; renderOut(); };
      l.appendChild(i); wrap.appendChild(l);
    });
    box.appendChild(wrap);
  }

  function currentInput(){
    return {
      salary: state.salary, expenses: state.expenses, decision: state.decision,
      params: state.p[state.decision],
      salaryGrowth: state.a.salaryGrowth, inflation: state.a.inflation, savingsReturn: state.a.savingsReturn
    };
  }

  function renderOut(){
    const box = $('#twOut'); if (!box) return;
    const r = TW.compare(currentInput());
    const dec = DEC.find(d => d.id === state.decision);
    const maxNW = Math.max.apply(null, r.years.map(y => Math.max(Math.abs(r.A[y].netWorth), Math.abs(r.B[y].netWorth), 1)));
    let html = '';
    r.years.forEach(y => {
      const A = r.A[y], B = r.B[y], d = r.diff[y];
      html += `<div class="tw-sec">بعد ${AR(y)} سنين (${AR(A.year)})</div>
        <div class="tw-cmp">
          <div class="tw-col"><h4>لو كملت زي ما انت</h4>
            <div class="tw-big">${money(A.netWorth)}</div>
            <div class="tw-sm">مدخرات ${money(A.cash)} · قيمة أصول ${money(A.asset)}</div>
          </div>
          <div class="tw-col"><h4>لو ${dec.nm}</h4>
            <div class="tw-big">${money(B.netWorth)}</div>
            <div class="tw-sm">مدخرات ${money(B.cash)} · قيمة أصول ${money(B.asset)}${B.debt ? ' · باقي تمويل ' + money(B.debt) : ''}</div>
          </div>
        </div>
        <div class="tw-diff ${d >= 0 ? 'pos' : 'neg'}">${d >= 0 ? '＋' : '－'} ${money(Math.abs(d))} ${d >= 0 ? 'أحسن' : 'أقل'} · بالقيمة الحقيقية بعد التضخم ${money(B.realNet)}</div>
        <div class="tw-bars">
          <div class="tw-bar-row">خطة أ ${money(A.netWorth)}<div class="tw-bar-track"><div class="tw-bar-a" style="width:${Math.round(Math.abs(A.netWorth) / maxNW * 100)}%"></div></div></div>
          <div class="tw-bar-row">خطة ب ${money(B.netWorth)}<div class="tw-bar-track"><div class="tw-bar-b" style="width:${Math.round(Math.abs(B.netWorth) / maxNW * 100)}%"></div></div></div>
        </div>`;
    });
    const p = state.p[state.decision] || {};
    let ass = `الافتراضات: زيادة سنوية للراتب ${AR(state.a.salaryGrowth * 100)}% · تضخم ${AR(state.a.inflation * 100)}% · عائد على الادخار ${AR(state.a.savingsReturn * 100)}% · عائد الادخار بيتحسب على الرصيد التراكمي مرة كل سنة.`;
    if (state.decision === 'car') ass += ` العربية بتفقد ١٥% من قيمتها كل سنة، ومصاريف التشغيل ${money(p.running)} في الشهر، وبتوفر عليك مواصلات ${money(p.transportNow)}.`;
    if (state.decision === 'home') ass += ` السكن بيزيد ٣% في السنة، والصيانة ${money(p.maintenance)} في الشهر، وبيوفر عليك إيجار ${money(p.rentNow)}.`;
    if (state.decision === 'save') ass += ` الادخار الإضافي ${money(p.extra)} في الشهر بيتحول كله لاستثمار بعائد الافتراض اللي فوق.`;
    ass += ` الرقم «بعد X سنين» = مدخراتك + قيمة الأصل − اللي فاضل من التمويل.`;
    html += `<div class="tw-ass">${ass}</div>`;
    box.innerHTML = html;
    drawShare(r, dec);
  }

  function drawShare(r, dec){
    const cv = $('#twCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height, M = 76;
    ctx.direction = 'rtl'; ctx.textAlign = 'right';
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0d6b4f'); g.addColorStop(1, '#08402f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#ffffff'; ctx.font = '700 64px Cairo, sans-serif';
    ctx.fillText('توأم الدخل', W - M, 128);
    ctx.font = '400 30px Cairo, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.82)';
    ctx.fillText(`راتب ${money(r.base.salary)} في الشهر · مصاريف ${money(r.base.expenses)}`, W - M, 184);
    ctx.font = '700 36px Cairo, sans-serif'; ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`القرار: ${dec.nm}`, W - M, 246);

    const cardW = W - M * 2, cardH = 360, gap = 26, barMax = cardW - 430;
    const barRight = M + 30 + barMax;
    const maxNW = Math.max.apply(null, r.years.map(y => Math.max(r.A[y].netWorth, r.B[y].netWorth, 1)));
    let top = 296;
    r.years.forEach(y => {
      const A = r.A[y], B = r.B[y], d = r.diff[y];
      ctx.fillStyle = 'rgba(255,255,255,.10)';
      roundRect(ctx, M, top, cardW, cardH, 28); ctx.fill();
      ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = '700 36px Cairo, sans-serif';
      ctx.fillText(`بعد ${AR(y)} سنين`, W - M - 34, top + 66);

      const rows = [
        {lbl:'لو كملت زي ما انت', val:A.netWorth, col:'rgba(255,255,255,.5)', y:top + 140},
        {lbl:`لو ${dec.nm}`,      val:B.netWorth, col:'#7fe3b6',            y:top + 250}
      ];
      rows.forEach(row => {
        ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '400 26px Cairo, sans-serif';
        ctx.fillText(row.lbl, W - M - 34, row.y);
        ctx.fillStyle = '#fff'; ctx.font = '700 34px Cairo, sans-serif';
        ctx.fillText(money(row.val), W - M - 34, row.y + 42);
        const bw = Math.max(8, Math.round(Math.abs(row.val) / maxNW * barMax));
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        roundRect(ctx, barRight - barMax, row.y + 6, barMax, 24, 12); ctx.fill();
        ctx.fillStyle = row.col;
        roundRect(ctx, barRight - bw, row.y + 6, bw, 24, 12); ctx.fill();
      });

      ctx.textAlign = 'right'; ctx.fillStyle = d >= 0 ? '#b9f5d9' : '#ffc9c2'; ctx.font = '700 32px Cairo, sans-serif';
      ctx.fillText(`${d >= 0 ? '＋' : '－'} ${money(Math.abs(d))} ${d >= 0 ? 'أحسن' : 'أقل'}`, W - M - 34, top + cardH - 36);
      top += cardH + gap;
    });

    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = '400 27px Cairo, sans-serif';
    const lines = [
      `افتراضات: زيادة سنوية للراتب ${AR(r.base.salaryGrowth * 100)}% · تضخم ${AR(r.base.inflation * 100)}% · عائد على الادخار ${AR(r.base.savingsReturn * 100)}%`,
      'الأرقام بالقيمة الاسمية، والقيمة الحقيقية بعد التضخم مكتوبة تحت كل مقارنة.',
      'دي توقعات مش وعد، ومش نصيحة مالية.'
    ];
    lines.forEach((t, i) => ctx.fillText(t, W - M, top + 44 + i * 48));
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '400 26px Cairo, sans-serif';
    ctx.fillText('جيبي — حساب مصاريفك بالعربي', W - M, H - 58);
  }
  function roundRect(ctx, x, y, w, h, r){
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  function init(){
    const sec = $('#view-twin');
    if (sec && !sec.dataset.ready){
      sec.innerHTML = MARKUP; sec.dataset.ready = '1';
      $('#twBack').onclick = backHome;
      $('#twAgain').onclick = () => { state.decision = 'car'; buildChips(); buildParams(); renderOut(); window.scrollTo(0,0); };
      $('#twSalary').oninput = e => { state.salary = +e.target.value || 0; renderOut(); };
      $('#twExp').oninput = e => { state.expenses = +e.target.value || 0; renderOut(); };
      $('#twGrow').oninput = e => { state.a.salaryGrowth = (+e.target.value || 0) / 100; renderOut(); };
      $('#twInfl').oninput = e => { state.a.inflation = (+e.target.value || 0) / 100; renderOut(); };
      $('#twRet').oninput = e => { state.a.savingsReturn = (+e.target.value || 0) / 100; renderOut(); };
      $('#twShare').onclick = () => {
        const cv = $('#twCanvas'); cv.style.display = 'block';
        cv.toBlob(b => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(b); a.download = 'توأم-الدخل.png'; a.click();
          if (typeof toast === 'function') toast('نزلت الصورة ✓');
        }, 'image/png');
      };
      buildChips(); buildParams(); renderOut();
    }
    const op = $('#openTwin'); if (op) op.onclick = openView;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
