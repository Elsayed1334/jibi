/* جيبي — «توأم الدخل»: مقارنة قرار واحد على ٥ و١٠ سنين
   كل الأرقام تقديرات مبنية على افتراضات مكتوبة في الشاشة، ومش نصيحة مالية. */
'use strict';
const TW = {};

TW.DEFAULTS = {
  salary: 12000,        // راتب شهري صافي
  expenses: 8000,       // مصاريف شهرية حالية (بدون القرار)
  salaryGrowth: 0.03,   // زيادة سنوية متوقعة
  inflation: 0.03,      // تضخم سنوي
  savingsReturn: 0.04,  // عائد سنوي على الادخار/الاستثمار
  years: [5, 10]
};

TW.DECISIONS = [
  {id:'none', nm:'من غير تغيير', ic:'➖'},
  {id:'car',  nm:'أشتري عربية', ic:'🚗'},
  {id:'home', nm:'أشتري سكن', ic:'🏠'},
  {id:'save', nm:'أزوّد الادخار', ic:'💰'}
];

/* خيارات كل قرار (قيم افتراضية معقولة للسوق السعودي، المستخدم يقدر يغيرها) */
TW.PARAMS = {
  car:  {down: 20000, monthly: 1450, months: 60, price: 95000, depreciation: 0.15, running: 700, transportNow: 600},
  home: {down: 80000, monthly: 3200, months: 300, price: 700000, appreciation: 0.03, maintenance: 400, rentNow: 2500},
  save: {extra: 1000}
};

/* يطلع الثروة المتوقعة بعد n سنة لخطة معينة */
TW.project = (base, decision, params, years) => {
  const p = Object.assign({}, TW.PARAMS[decision] || {}, params || {});
  const g = base.salaryGrowth, inf = base.inflation, r = base.savingsReturn;
  const maxY = Math.max.apply(null, years);
  let cash = 0, totalInterest = 0, totalPaid = 0;
  const out = {};
  const startYear = new Date().getFullYear();

  if (decision === 'car' || decision === 'home') cash -= p.down;

  for (let y = 1; y <= maxY; y++) {
    const salary = base.salary * Math.pow(1 + g, y - 1);
    let exp = base.expenses * Math.pow(1 + inf, y - 1);
    let asset = 0, debt = 0, replaced = 0;

    if (decision === 'car') {
      const paidMonths = Math.min(p.months, y * 12);
      const remaining = p.months - paidMonths;
      exp += (remaining > 0 ? p.monthly : 0) + p.running;
      replaced = p.transportNow;
      totalPaid += ((remaining > 0 ? p.monthly : 0) + p.running) * 12;
      asset = p.price * Math.pow(1 - p.depreciation, y);
      debt = p.monthly * remaining;
    } else if (decision === 'home') {
      const paidMonths = Math.min(p.months, y * 12);
      const remaining = p.months - paidMonths;
      exp += (remaining > 0 ? p.monthly : 0) + p.maintenance;
      replaced = p.rentNow;
      totalPaid += ((remaining > 0 ? p.monthly : 0) + p.maintenance) * 12;
      asset = p.price * Math.pow(1 + p.appreciation, y);
      debt = p.monthly * remaining;
    }

    exp -= replaced;
    let yearlySave = (salary - exp) * 12;
    if (decision === 'save') yearlySave += p.extra * 12;
    cash = cash * (1 + r) + yearlySave;

    if (years.indexOf(y) >= 0) {
      const netWorth = cash + asset - debt;
      out[y] = {year: startYear + y, cash: Math.round(cash), asset: Math.round(asset), debt: Math.round(debt),
                netWorth: Math.round(netWorth), realNet: Math.round(netWorth / Math.pow(1 + inf, y))};
    }
  }
  return out;
};

/* مقارنة كاملة */
TW.compare = (input) => {
  const base = Object.assign({}, TW.DEFAULTS, input || {});
  const years = base.years || TW.DEFAULTS.years;
  const planA = TW.project(base, 'none', null, years);
  const planB = TW.project(base, base.decision || 'car', base.params || null, years);
  const res = {years: years, base: base, A: planA, B: planB, diff: {}};
  years.forEach(y => { res.diff[y] = planB[y].netWorth - planA[y].netWorth; });
  return res;
};

if (typeof module !== 'undefined') module.exports = TW;
