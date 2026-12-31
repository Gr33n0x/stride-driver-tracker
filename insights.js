// Stride: bills due soon, odometer check, weekly review, 
(function () {
  const J = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const RM = (n) => 'RM ' + n.toFixed(2);
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  function box(i, id) {
    const sec = document.querySelector('main').children[i];
    let el = document.getElementById(id);
    if (!el) { el = document.createElement('div'); el.id = id; el.className = 'mt-3 pt-3 border-t border-slate-800 text-xs space-y-1'; sec.appendChild(el); }
    return el;
  }
  function due() {
    const bills = J('stride_bills', []), paid = J('stride_bills_paid', {}), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), rows = [];
    const ym = (x) => +x.slice(0, 4) * 12 + +x.slice(5, 7);
    [-1, 0, 1].forEach((n) => {
      const first = new Date(today.getFullYear(), today.getMonth() + n, 1), m = iso(first).slice(0, 7);
      bills.forEach((b) => {
        if (!b.due || (b.month && (b.repeat ? m < b.month : m !== b.month)) || (paid[m] || []).includes(b.id)) return;
        const off = b.date && b.month ? Math.max(0, ym(b.date) - ym(b.month)) : 0, mo = first.getMonth() + off;
        const D = new Date(first.getFullYear(), mo, Math.min(b.due, new Date(first.getFullYear(), mo + 1, 0).getDate()));
        const d = Math.round((D - today) / 864e5);
        if (d <= 7 && (d >= 0 || n === 0)) rows.push({ b, d });
      });
    });
    box(1, 'due-soon').innerHTML = '<strong>Bil dalam 7 hari</strong>' + (rows.sort((a, c) => a.d - c.d).map(({ b, d }) =>
      `<div class="flex justify-between ${d < 0 ? 'text-rose-400' : ''}"><span>${esc(b.name)} (${d < 0 ? 'lewat ' + -d + ' hari' : d === 0 ? 'hari ini' : d + ' hari lagi'})</span><span>${RM(Number(b.amount) || 0)}</span></div>`).join('') || '<div class="text-slate-400">Tiada bil belum dibayar.</div>');
  }
  function odo() {
    const cur = parseFloat((document.getElementById('current-odometer') || {}).textContent) || 0;
    const top = Math.max(0, ...J('stride_service_records', []).map((s) => Number(s.km) || 0));
    const el = box(7, 'odo-check'), bad = cur > 0 && top > cur;
    el.classList.toggle('hidden', !bad);
    el.innerHTML = bad ? `<div class="text-amber-300 font-semibold">⚠️ Semak odometer: semasa ${cur} km, tetapi rekod servis sampai ${top} km. Baki servis mungkin salah.</div>` : '';
  }
  function week() {
    const span = (from) => {
      const set = new Set(Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - from - i); return iso(d); }));
      const r = records.filter((x) => set.has(x.date) && !x.weekly), h = r.filter((x) => Number(x.hours) > 0), km = sum(r, (x) => x.distance);
      return { inc: sum(r, (x) => x.income), net: sum(r, (x) => x.income) - sum(r, (x) => x.totalExpenses), fuel: km ? sum(r, (x) => x.fuel) / km : 0, rate: h.length ? sum(h, (x) => x.income) / sum(h, (x) => x.hours) : 0 };
    };
    const a = span(0), b = span(7);
    const row = (n, x, y) => `<div class="flex justify-between"><span class="text-slate-400">${n}</span><span>${RM(x)} <span class="text-slate-500">(lepas ${RM(y)})</span></span></div>`;
    box(4, 'week-review').innerHTML = '<strong>7 hari ini vs 7 hari sebelum</strong>' + row('Pendapatan', a.inc, b.inc) + row('Untung bersih', a.net, b.net) + row('Minyak/km', a.fuel, b.fuel) + row('RM/jam', a.rate, b.rate)
  }
  const old = window.renderExtras;
  const draw = () => [due, odo, week].forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  window.renderExtras = function () { if (old) old(); draw(); };
  draw();
})();
