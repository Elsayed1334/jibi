/* جيبي — استيراد كشف البنك + قصة الشهر
   كل الحساب في المتصفح: الملف ما يطلعش من الجهاز. */
'use strict';

/* ---------- أدوات عامة ---------- */
const S = {};
S.AR_DIGITS = {'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};
S.toEnDigits = s => String(s||'').replace(/[٠-٩۰-۹]/g, d => S.AR_DIGITS[d] || d);
S.norm = s => S.toEnDigits(s).replace(/[\u200e\u200f\u061c\u202a-\u202e]/g,'').replace(/\s+/g,' ').trim();

/* رقم بصيغة 1,234.56 أو 1.234,56 أو (1,234.56) */
S.parseAmount = raw => {
  let t = S.norm(raw).replace(/\u066b/g,'.').replace(/\u066c/g,',').replace(/[^\d.,()\-]/g,'');
  if (!t) return null;
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1,-1); }
  if (t.includes(',') && t.includes('.')) {
    t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g,'').replace(',', '.') : t.replace(/,/g,'');
  } else if (t.includes(',')) {
    const parts = t.split(',');
    t = parts[parts.length-1].length === 2 ? t.replace(/,/g,'.') : t.replace(/,/g,'');
  }
  const v = parseFloat(t);
  if (!isFinite(v)) return null;
  return neg ? -v : v;
};

S.parseDate = raw => {
  const t = S.norm(raw);
  let m = t.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (m) return m[1]+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[3]).padStart(2,'0');
  m = t.match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})/);
  if (m) {
    let y = m[3].length === 2 ? '20'+m[3] : m[3];
    let d = +m[1], mo = +m[2];
    if (mo > 12 && d <= 12) { const x = d; d = mo; mo = x; }
    if (mo > 12 || d > 31) return null;
    return y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0');
  }
  return null;
};

const MONTH_NAMES = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
S.monthLabel = ym => { const [y,m] = ym.split('-'); return MONTH_NAMES[+m-1] + ' ' + y; };

/* ---------- التصنيف التلقائي ---------- */
/* كل قاعدة: كلمات مفتاحية (عربي/إنجليزي) → فئة. الترتيب مهم: الأخص الأول. */
S.RULES = [
  ["fun", ["netflix", "نتفليكس", "shahid", "شاهد", "spotify", "سبوتيفاي", "anghami", "أنغامي", "انغامي", "osn", "youtube premium", "يوتيوب بريميوم", "icloud", "apple.com", "apple one", "google one", "google play", "playstation", "بلايستيشن", "xbox", "steam", "twitch", "cinema", "سينما", "amc", "vox", "موڤي", "game pass", "adobe", "canva", "chatgpt", "openai", "crunchyroll", "disney", "ديزني", "لعبة"]],
  ["food", ["panda", "بنده", "بندة", "tamimi", "التميمي", "othaim", "العثيم", "lulu", "لولو", "carrefour", "كارفور", "danube", "الدانوب", "hyper panda", "hungerstation", "هنجرستيشن", "jahez", "جاهز", "mrsool", "مرسول", "toyou", "تويو", "chefz", "شيفز", "mcdonald", "ماكدونالدز", "herfy", "هرفي", "kudu", "كودو", "al tazaj", "الطازج", "kfc", "burger", "برجر", "pizza", "بيتزا", "starbucks", "ستاربكس", "dunkin", "دانكن", "barns", "بارنز", "cafe", "كافيه", "كوفي", "coffee", "restaurant", "مطعم", "بقالة", "سوبرماركت", "هايبر", "bakery", "مخبز", "shawarma", "شاورما", "juice", "عصير", "dairy", "ألبان", "المراعي", "almarai", "nadec", "ندى"]],
  ["transport", ["careem", "كريم", "uber", "اوبر", "أوبر", "bolt", "بولت", "jeeny", "جيني", "petrol", "بنزين", "وقود", "محطة", "fuel", "sasco", "ساسكو", "نفط", "aramco", "أرامكو", "parking", "مواقف", "saptco", "سابتكو", "حافلات", "taxi", "تاكسي", "مترو", "metro", "darb", "درب", "car wash", "غسيل سيارة", "صيانة سيارة", "زيت"]],
  ["bills", ["stc", "اس تي سي", "موبايلي", "mobily", "زين", "zain", "سلام", "salam", "virgin", "فيرجن", "كهرباء", "electricity", "sadad", "سداد", "مياه", "water", "nwc", "فاتورة", "bill", "انترنت", "internet", "fiber", "الياف", "اتصالات", "هاتف", "جوال", "lebara", "ليبارا", "friendi", "فرندي"]],
  ["home", ["ايجار", "إيجار", "rent", "سكن", "عقار", "إسكان", "eskan", "صيانة", "سباكة", "كهربائي", "دهان", "أثاث", "اثاث", "ikea", "ايكيا", "home box", "هوم بوكس", "homebox", "saco", "ساكو", "ديكور", "مفروشات", "ستائر", "مطبخ", "غسالة", "ثلاجة", "تكييف"]],
  ["health", ["صيدلية", "صيدليات", "pharmacy", "النهدي", "nahdi", "الدواء", "dawaa", "مستشفى", "hospital", "عيادة", "clinic", "طبيب", "دكتور", "مختبر", "lab", "أسنان", "اسنان", "dental", "علاج", "medical", "health", "صحة", "المواساة", "mouwasat", "سليمان الحبيب", "habib", "بصريات", "نظارات", "optics"]],
  ["shop", ["amazon", "أمازون", "نون", "noon", "jumia", "جوميا", "namshi", "نمشي", "shein", "شي ان", "extra", "اكسترا", "جرير", "jarir", "h&m", "zara", "زارا", "uniqlo", "يونيكلو", "adidas", "nike", "نايك", "مول", "mall", "متجر", "store", "shop", "سوق", "تخفيضات", "electronics", "الكترونيات", "سامسونج", "samsung", "huawei", "هواوي", "honor", "شاحن"]]
];
S.SUBSCRIPTION_KW = ['netflix','نتفليكس','shahid','شاهد','spotify','سبوتيفاي','anghami','أنغامي','osn','icloud','apple one','google one','youtube premium','game pass','adobe','canva','chatgpt','openai','crunchyroll','disney','ديزني','prime video','microsoft 365','office 365','dropbox','notion','linkedin premium'];

S.merchantKey = desc => {
  let d = S.norm(desc).toLowerCase();
  d = d.replace(/[0-9]{3,}/g,' ').replace(/[^a-z\u0621-\u064a\s&.-]/g,' ').replace(/\s+/g,' ').trim();
  return d.split(' ').slice(0,4).join(' ');
};

S.guessCat = (desc, overrides) => {
  const d = S.norm(desc).toLowerCase();
  const mk = S.merchantKey(desc);
  if (overrides && overrides[mk]) return overrides[mk];
  for (const [cat, kws] of S.RULES) {
    for (const kw of kws) if (d.includes(kw)) return cat;
  }
  return 'other';
};
S.BRANDS = [['netflix','نتفليكس'],['شاهد','شاهد'],['shahid','شاهد'],['spotify','سبوتيفاي'],['anghami','أنغامي'],['أنغامي','أنغامي'],['icloud','آي كلاود'],['apple','آبل'],['google','جوجل'],['youtube','يوتيوب'],['osn','أو إس إن'],['adobe','أدوبي'],['canva','كانفا'],['chatgpt','شات جي بي تي'],['openai','أوبن إيه آي'],['disney','ديزني'],['crunchyroll','كرانشي رول'],['game pass','جيم باس'],['microsoft','مايكروسوفت'],['dropbox','دروب بوكس'],['notion','نوشن'],['prime video','أمازون برايم'],['amazon','أمازون'],['نون','نون'],['noon','نون'],['panda','بنده'],['بنده','بنده'],['tamimi','التميمي'],['التميمي','التميمي'],['othaim','العثيم'],['العثيم','العثيم'],['hungerstation','هنجرستيشن'],['هنجرستيشن','هنجرستيشن'],['jahez','جاهز'],['جاهز','جاهز'],['mrsool','مرسول'],['مرسول','مرسول'],['careem','كريم'],['كريم','كريم'],['uber','أوبر'],['stc','إس تي سي'],['موبايلي','موبايلي'],['mobily','موبايلي'],['زين','زين'],['zain','زين'],['نهدي','النهدي'],['nahdi','النهدي'],['النهدي','النهدي'],['جرير','جرير'],['jarir','جرير'],['اكسترا','إكسترا'],['extra','إكسترا'],['ساسكو','ساسكو'],['sasco','ساسكو'],['ikea','ايكيا'],['ايكيا','ايكيا'],['saco','ساكو'],['ساكو','ساكو']];
S.brandName = s => {
  const d = S.norm(s).toLowerCase();
  for (const [kw, nm] of S.BRANDS) if (d.includes(kw)) return nm;
  return S.norm(s).split(' ').slice(0,3).join(' ');
};
S.isSubscriptionMerchant = desc => {
  const d = S.norm(desc).toLowerCase();
  return S.SUBSCRIPTION_KW.some(k => d.includes(k));
};

/* ---------- استخراج الحركات من صفوف ---------- */
/* صف = مصفوفة خلايا (نص). بنلاقي صف العناوين ونعرف الأعمدة منه. */
S.HEAD_KEYS = {
  date: ['تاريخ','التاريخ','date','transaction date','posting date','تاريخ العملية','تاريخ الحركة'],
  desc: ['وصف','البيان','التفاصيل','description','details','narrative','transaction details','بيان العملية','البيان'],
  debit: ['مدين','سحب','خصم','debit','withdrawal','dr','مدين (سحب)','المبلغ المدين'],
  credit: ['دائن','إيداع','deposit','credit','cr','المبلغ الدائن','دائن (إيداع)'],
  amount: ['مبلغ','المبلغ','amount','value','القيمة','مبلغ العملية'],
  balance: ['رصيد','الرصيد','balance','الرصيد المتبقي','running balance']
};
S.findCols = cells => {
  const map = {};
  cells.forEach((c, i) => {
    const t = S.norm(c).toLowerCase();
    if (!t) return;
    for (const [k, keys] of Object.entries(S.HEAD_KEYS)) {
      if (map[k] != null) continue;
      if (keys.some(kw => t === kw || t.includes(kw))) map[k] = i;
    }
  });
  const hasDate = map.date != null, hasMoney = map.debit != null || map.credit != null || map.amount != null;
  return (hasDate && hasMoney) ? map : null;
};

/* يحوّل صف لعملية، أو null */
S.rowToTx = (cells, cols) => {
  if (!cols) return null;
  const dateRaw = cells[cols.date];
  const date = S.parseDate(dateRaw);
  if (!date) return null;
  const desc = S.norm(cells[cols.desc] != null ? cells[cols.desc] : cells.join(' '));
  let amount = null, kind = 'out';
  if (cols.debit != null || cols.credit != null) {
    const dv = cols.debit != null ? S.parseAmount(cells[cols.debit]) : null;
    const cv = cols.credit != null ? S.parseAmount(cells[cols.credit]) : null;
    if (dv && Math.abs(dv) > 0.009) { amount = Math.abs(dv); kind = 'out'; }
    else if (cv && Math.abs(cv) > 0.009) { amount = Math.abs(cv); kind = 'in'; }
  }
  if (amount == null && cols.amount != null) {
    const v = S.parseAmount(cells[cols.amount]);
    if (v != null && Math.abs(v) > 0.009) { amount = Math.abs(v); kind = v < 0 ? 'out' : 'in'; }
  }
  if (amount == null || amount === 0) return null;
  const bal = cols.balance != null ? S.parseAmount(cells[cols.balance]) : null;
  return { date, desc, amount, kind, balance: (bal == null ? null : bal) };
};

/* يحوّل مصفوفة صفوف (من Excel أو من أسطر PDF) لعمليات */
S.rowsToTxs = rows => {
  let cols = null, out = [], headerIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    const c = S.findCols(rows[i]);
    if (c) { cols = c; headerIdx = i; break; }
  }
  if (!cols) return { txs: out, cols: null, headerIdx: -1 };
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const tx = S.rowToTx(rows[i], cols);
    if (tx) out.push(tx);
  }
  return { txs: out, cols, headerIdx };
};

/* ---------- قراءة الملفات ---------- */
S.fileKind = name => {
  const n = (name||'').toLowerCase();
  if (n.endsWith('.pdf')) return 'pdf';
  if (n.endsWith('.xlsx') || n.endsWith('.xls') || n.endsWith('.xlsm')) return 'excel';
  if (n.endsWith('.csv') || n.endsWith('.txt')) return 'csv';
  return 'unknown';
};

S.readExcelRows = async (buf) => {
  const wb = XLSX.read(new Uint8Array(buf), {type:'array', cellDates:true, raw:false});
  const rows = [];
  wb.SheetNames.forEach(nm => {
    const sh = wb.Sheets[nm];
    const arr = XLSX.utils.sheet_to_json(sh, {header:1, raw:false, defval:''});
    arr.forEach(r => rows.push(r.map(c => (c==null?'':String(c)))));
  });
  return rows;
};

S.readCsvRows = async (buf) => {
  const txt = new TextDecoder('utf-8').decode(buf);
  const lines = txt.split(/\r?\n/).filter(l => l.trim());
  const sep = (lines[0].match(/;/g)||[]).length > (lines[0].match(/,/g)||[]).length ? ';' : ',';
  return lines.map(l => l.split(sep).map(c => c.replace(/^"|"$/g,'').trim()));
};

/* PDF: نجمع الكلمات في سطور حسب الإحداثيات، ونجمع كل سطر خلايا حسب الفراغات */
S.readPdfRows = async (buf, password) => {
  const task = pdfjsLib.getDocument({data:new Uint8Array(buf), password:password||undefined, useSystemFonts:true});
  const doc = await task.promise;
  const rows = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items = tc.items.filter(it => it.str && it.str.trim());
    const lines = [];
    items.forEach(it => {
      const x = it.transform[4], y = it.transform[5];
      let line = lines.find(L => Math.abs(L.y - y) < 4);
      if (!line) { line = {y, cells:[]}; lines.push(line); }
      line.cells.push({x, w:it.width||0, s:it.str});
    });
    lines.sort((a,b) => b.y - a.y);
    lines.forEach(L => {
      L.cells.sort((a,b) => a.x - b.x);
      const cells = [], xs = []; let cur = '', curX = null, lastEnd = null;
      L.cells.forEach(c => {
        if (lastEnd != null && (c.x - lastEnd) > 12) { cells.push(cur.trim()); xs.push(curX); cur = ''; curX = null; }
        if (curX == null) curX = c.x;
        cur += (cur ? ' ' : '') + c.s;
        lastEnd = c.x + c.w;
      });
      if (cur.trim()) cells.push(cur.trim());
      if (cells.length) rows.push({cells, xs, items:L.cells});
    });
  }
  doc.destroy && doc.destroy();
  return rows;
};


/* PDF: نربط العناصر بأعمدة العناوين حسب الإحداثي الأفقي */
S.pdfTxs = rows => {
  const keyOf = t => {
    const s = S.norm(t).toLowerCase();
    for (const [k, keys] of Object.entries(S.HEAD_KEYS)) {
      for (const kw of keys) if (s === kw || (kw.length > 3 && s.includes(kw))) return k;
    }
    return null;
  };
  let head = -1, cols = null;
  for (let i = 0; i < rows.length; i++) {
    const joined = S.norm(rows[i].cells.join(' ')).toLowerCase();
    const hasDate = S.HEAD_KEYS.date.some(k => joined.includes(k));
    const hasMoney = S.HEAD_KEYS.debit.some(k => joined.includes(k)) || S.HEAD_KEYS.credit.some(k => joined.includes(k)) || S.HEAD_KEYS.amount.some(k => joined.includes(k));
    if (!(hasDate && hasMoney)) continue;
    const c = {};
    (rows[i].items || []).forEach(it => { const k = keyOf(it.str || it.s); if (k && c[k] == null) c[k] = it.x; });
    if (c.date != null && (c.debit != null || c.credit != null || c.amount != null)) { cols = c; head = i; break; }
  }
  if (!cols) return null;
  const out = [];
  for (let i = head + 1; i < rows.length; i++) {
    const r = rows[i], parts = [];
    const obj = {date:null, debit:null, credit:null, amount:null, balance:null};
    (r.items || []).forEach(it => {
      const x = it.x, s = it.str || it.s;
      let best = null, bd = 1e9;
      for (const k in cols) { const d = Math.abs(cols[k] - x); if (d < bd) { bd = d; best = k; } }
      if (!best || bd > 150 || best === 'desc') { parts.push(s); return; }
      if (obj[best] == null && /[\d]/.test(s)) obj[best] = s;
      else if (obj[best] == null) obj[best] = s;
      else parts.push(s);
    });
    const tx = S.rowToTx([obj.date, parts.join(' '), obj.debit, obj.credit, obj.amount, obj.balance],
                         {date:0, desc:1, debit:2, credit:3, amount:4, balance:5});
    if (tx) out.push(tx);
  }
  return out;
};

/* لو مفيش صف عناوين: نحاول سطر سطر */
S.linesToTxs = rows => {
  const out = [];
  rows.forEach(cells => {
    const joined = cells.join(' ');
    const date = S.parseDate(joined);
    if (!date) return;
    const nums = (S.toEnDigits(joined).match(/-?\d[\d,]*(?:\.\d{1,2})?/g) || [])
      .map(x => S.parseAmount(x)).filter(v => v != null);
    if (!nums.length) return;
    let amount = null, kind = 'out';
    const tail = nums.slice(-3);
    if (tail.length >= 2) { amount = Math.abs(tail[tail.length-2]); }
    else amount = Math.abs(tail[0]);
    if (!amount) return;
    const low = joined.toLowerCase();
    if (/إيداع|ايداع|deposit|دائن|credit|راتب|salary/.test(low)) kind = 'in';
    const desc = joined.replace(/\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}/,'').replace(/-?\d[\d,]*(?:\.\d{1,2})?/g,' ').replace(/\s+/g,' ').trim();
    out.push({date, desc: desc.slice(0,120), amount, kind, balance:null});
  });
  return out;
};

/* الدالة الرئيسية: ملف → نتيجة */
S.parseFile = async (file, password) => {
  const kind = S.fileKind(file.name);
  if (kind === 'unknown') return {ok:false, reason:'unsupported', msg:'الصيغة دي مش مدعومة. المسموح: PDF أو Excel (xlsx/xls) أو CSV.'};
  const buf = await file.arrayBuffer();
  let rows = [], viaPdf = false;
  try {
    if (kind === 'excel') rows = await S.readExcelRows(buf);
    else if (kind === 'csv') rows = await S.readCsvRows(buf);
    else { rows = await S.readPdfRows(buf, password); viaPdf = true; }
  } catch (e) {
    const m = String(e && e.message || e);
    if (/password/i.test(m)) return {ok:false, reason:'password', msg:'الملف محمي بكلمة سر. اكتب كلمة السر اللي البنك بعتها (غالبًا رقم الهوية أو تاريخ الميلاد).'};
    return {ok:false, reason:'error', msg:'مش قادر أفتح الملف: ' + m};
  }
  if (viaPdf) {
    const chars = rows.reduce((n,r) => n + (r.cells ? r.cells.join('') : r.join('')).length, 0);
    if (chars < 40) return {ok:false, reason:'scanned', msg:'الـPDF ده صورة ممسوحة (مفيش نص جواه)، فمش قادر أقرأ الأرقام. نزّل الكشف من تطبيق البنك كـ Excel أو CSV، أو اطلب من البنك نسخة نصية.'};
  }
  let res, txs = [];
  if (viaPdf) { const pt = S.pdfTxs(rows); if (pt && pt.length) { txs = pt; res = {cols:'pdf'}; } }
  if (!txs.length) { res = S.rowsToTxs(rows.map(r => r.cells || r)); txs = res.txs; }
  if (!txs.length) txs = S.linesToTxs(rows.map(r => r.cells || r));
  if (!txs.length) return {ok:false, reason:'noparse', msg:'الملف اتفتح بس مش لاقي فيه جدول حركات (تاريخ + مبلغ). تأكد إنه كشف حساب فعلي، أو ابعتلي اسم البنك وأنا أظبط القارئ له.'};
  txs = txs.filter(t => t.date >= '2000-01-01' && t.amount < 10000000);
  return {ok:true, txs, cols:res.cols, viaPdf, rows:rows.length};
};

/* ---------- التحليل وقصة الشهر ---------- */
S.fmtN = n => {
  const r = Math.round((n||0)*100)/100;
  const s = (Number.isInteger(r) ? String(r) : r.toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return s.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
};
S.pct = (part, whole) => whole > 0 ? Math.round(part/whole*100) : 0;

S.analyze = (txs, cats) => {
  const out = txs.filter(t => t.kind === 'out');
  const inc = txs.filter(t => t.kind === 'in');
  const totalOut = out.reduce((s,t) => s + t.amount, 0);
  const totalIn = inc.reduce((s,t) => s + t.amount, 0);
  const catName = id => { const c = (cats||[]).find(c => c.id === id); return c ? c.nm : 'أخرى'; };
  const catIcon = id => { const c = (cats||[]).find(c => c.id === id); return c ? c.ic : '📌'; };
  const byCatMap = {};
  out.forEach(t => { const k = t.cat || 'other'; byCatMap[k] = (byCatMap[k]||0) + t.amount; });
  const byCat = Object.entries(byCatMap).map(([id, amt]) => ({id, nm:catName(id), ic:catIcon(id), amt, pct:S.pct(amt, totalOut)}))
    .sort((a,b) => b.amt - a.amt);
  const merchants = {};
  out.forEach(t => { const k = S.merchantKey(t.desc) || t.desc; merchants[k] = merchants[k] || {nm:k, n:0, amt:0, months:new Set(), amounts:[], cat:t.cat};
    const m = merchants[k]; m.n++; m.amt += t.amount; m.months.add(t.date.slice(0,7)); m.amounts.push(t.amount); });
  const merList = Object.values(merchants).sort((a,b) => b.amt - a.amt);
  const subs = merList.filter(m => {
    const known = S.isSubscriptionMerchant(m.nm);
    if (known) return true;
    if (m.months.size >= 2 && m.n === m.months.size && (m.cat === 'fun' || m.cat === 'bills')) {
      const avg = m.amt / m.n;
      return m.amounts.every(a => Math.abs(a - avg) <= Math.max(2, avg*0.15));
    }
    return false;
  }).map(m => {
    const avg = m.amt / m.n;
    return {nm:m.nm, monthly:avg, months:m.months.size, n:m.n, known:S.isSubscriptionMerchant(m.nm)};
  }).sort((a,b) => b.monthly - a.monthly);
  const biggest = out.slice().sort((a,b) => b.amount - a.amount)[0] || null;
  const days = {};
  out.forEach(t => { days[t.date] = (days[t.date]||0) + t.amount; });
  const topDay = Object.entries(days).sort((a,b) => b[1]-a[1])[0] || null;
  const dayCount = new Set(out.map(t => t.date)).size || 1;
  const months = {};
  txs.forEach(t => { const k = t.date.slice(0,7); months[k] = (months[k]||0) + (t.kind === 'out' ? t.amount : 0); });
  return {out, inc, totalOut, totalIn, byCat, merList, subs, biggest, topDay, dayCount,
          avgDay: totalOut/dayCount, count: txs.length, countOut: out.length, months};
};

S.buildStory = (txs, cats) => {
  const allMonths = {};
  txs.forEach(t => { const k = t.date.slice(0,7); allMonths[k] = (allMonths[k]||0) + (t.kind === 'out' ? t.amount : 0); });
  const monthKeys = Object.keys(allMonths).sort();
  const mk = monthKeys[monthKeys.length-1] || (new Date()).toISOString().slice(0,7);
  const mTx = txs.filter(t => t.date.startsWith(mk));
  const a = S.analyze(mTx, cats);
  a.months = allMonths;
  const aAll = S.analyze(txs, cats);
  a.subs = aAll.subs;
  const paras = [];
  const label = S.monthLabel(mk);
  const subsTotal = a.subs.reduce((s,x) => s + x.monthly, 0);
  const nameOf = s => S.brandName(s);

  paras.push('في ' + label + ' خرج من جيبك ' + S.fmtN(a.totalOut) + ' ريال في ' + S.fmtN(a.countOut) + ' عملية' +
    (a.totalIn > 0 ? '، ودخل ' + S.fmtN(a.totalIn) + ' ريال، يعني الصافي ' + S.fmtN(a.totalIn - a.totalOut) + ' ريال' + ((a.totalIn - a.totalOut) < 0 ? ' (مصروف أكتر من الدخل).' : ' (وفرت جزء).') : '.'));

  if (a.byCat.length) {
    const top = a.byCat[0];
    let s = 'أكبر بند كان ' + top.nm + ' — ' + S.fmtN(top.amt) + ' ريال، يعني ' + S.fmtN(top.pct) + '٪ من مصروف الشهر.';
    if (a.byCat[1]) s += ' بعده ' + a.byCat[1].nm + ' (' + S.fmtN(a.byCat[1].pct) + '٪)';
    if (a.byCat[2]) s += ' ثم ' + a.byCat[2].nm + ' (' + S.fmtN(a.byCat[2].pct) + '٪).';
    else s += '.';
    paras.push(s);
  }
  if (a.biggest) {
    paras.push('أغلى عملية واحدة كانت ' + S.fmtN(a.biggest.amount) + ' ريال يوم ' + S.fmtN(a.biggest.date.slice(8)) + ' ' + label.split(' ')[0] + ' عند «' + nameOf(a.biggest.desc || 'غير معروف') + '».');
  }
  if (a.topDay && a.topDay[1] > 0) {
    paras.push('أكتر يوم صرفت فيه كان ' + S.fmtN(a.topDay[0].slice(8)) + ' ' + label.split(' ')[0] + ' (' + S.fmtN(a.topDay[1]) + ' ريال)، ومتوسط صرفك في اليوم اللي فيه حركة ' + S.fmtN(a.avgDay) + ' ريال.');
  }
  if (a.subs.length) {
    const names = a.subs.slice(0,4).map(s => '«' + nameOf(s.nm) + '» ' + S.fmtN(s.monthly) + ' ريال').join('، ');
    paras.push('لقيت ' + S.fmtN(a.subs.length) + ' اشتراك بيتخصم بشكل متكرر: ' + names + '. مجموعهم ' + S.fmtN(subsTotal) + ' ريال في الشهر، يعني ' + S.fmtN(subsTotal*12) + ' ريال في السنة لو سايبهم زي ما هم.');
  } else {
    paras.push('مفيش اشتراكات متكررة واضحة في الشهر ده.');
  }
  if (monthKeys.length > 1) {
    const prev = monthKeys[monthKeys.length-2];
    const diff = a.months[mk] - a.months[prev];
    paras.push('مقارنة بـ' + S.monthLabel(prev) + ': ' + (diff >= 0 ? 'زيادة ' : 'توفير ') + S.fmtN(Math.abs(diff)) + ' ريال (' + S.fmtN(S.pct(Math.abs(diff), a.months[prev])) + '٪).');
  }
  return {month:mk, label, stats:a, paras, subsTotal};
};
