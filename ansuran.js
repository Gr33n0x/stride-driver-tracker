// Stride: Ansuran Pembiayaan (daily instalments deducted from Grab earnings)
(function () {
  const KEY = 'stride_loans', DAY = 864e5;
  const RM = (n) => 'RM ' + (Number(n) || 0).toFixed(2);
  const vd = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : '');
  const clean = (l) => ({ id: Number(l.id) || Date.now(), name: String(l.name || '').slice(0, 40), principal: Math.max(0, Number(l.principal) || 0),
    start: vd(l.start), end: vd(l.end), daily: Math.max(0, Number(l.daily) || 0), remaining: Math.max(0, Number(l.remaining) || 0), asof: vd(l.asof) || localDateStr() });
  let loans = []; try { loans = (JSON.parse(localStorage.getItem(KEY)) || []).map(clean); } catch (e) { loans = []; }
  const save = () => localStorage.setItem(KEY, JSON.stringify(loans));
  const refresh = () => { save(); if (typeof renderApp === 'function') renderApp(); else window.renderLoans(); };
  const set = (el, h) => { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } };
  const D = (s) => new Date(s + 'T00:00:00'), todayD = () => D(localDateStr()), fmt = (d) => d.toLocaleDateString('en-GB');
  const MODE = 'stride_loan_mode', wdSet = () => Math.min(31, Math.max(1, parseInt(localStorage.getItem('stride_work_days'), 10) || 26));
  const mode = () => (localStorage.getItem(MODE) === 'worked' ? 'worked' : 'calendar');
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const workedDays = () => { const s = new Set(); (typeof records !== 'undefined' ? records : []).forEach((r) => { if (r.dayOff || !(Number(r.income) > 0)) return; if (r.weekly && r.weekStart) { for (let k = 0; k < 7; k++) s.add(iso(new Date(D(r.weekStart).getTime() + k * DAY))); } else s.add(r.date); }); return s; };
  const countDays = (from, to, set) => { let n = 0; for (let t = from; t <= to; t += DAY) if (set.has(iso(new Date(t)))) n++; return n; };
  const paidDays = (l) => (mode() === 'worked' ? countDays(D(l.asof).getTime() + DAY, todayD().getTime(), workedDays()) : Math.max(0, Math.round((todayD() - D(l.asof)) / DAY)));
  const remNow = (l) => (l.end && todayD() > D(l.end) ? 0 : Math.max(0, l.remaining - l.daily * paidDays(l)));
  const estFinish = (l) => (l.daily > 0 ? new Date(D(l.asof).getTime() + (mode() === 'worked' ? Math.ceil((Math.ceil(l.remaining / l.daily) * 30) / wdSet()) : Math.ceil(l.remaining / l.daily)) * DAY) : null);
  // an end date you enter decides when the deductions stop; otherwise it is estimated from balance / daily amount
  const finish = (l) => (l.end ? new Date(D(l.end).getTime() + DAY) : estFinish(l));
  const prep = (r) => { let daily = parseFloat(r.daily); if (!(daily > 0) && r.end) { const days = Math.max(1, Math.round((D(r.end) - D(r.asof)) / DAY) + 1); daily = Math.round((parseFloat(r.remaining) / days) * 100) / 100; } return { ...r, daily }; };

  // cost charged in month m: daily amount x days inside [start, finish); the current month stops at today when cap is true
  const cost = (m, cap) => {
    const y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1, ms = new Date(y, mo, 1), me = new Date(y, mo + 1, 0);
    const lim = cap && m === localDateStr().slice(0, 7) ? todayD() : me;
    return loans.reduce((s, l) => {
      const fin = finish(l), from = Math.max(ms, l.start ? D(l.start) : ms), to = Math.min(lim, fin ? fin.getTime() - DAY : lim);
      let n = Math.round((to - from) / DAY) + 1;
      if (n > 0 && mode() === 'worked') { const cm = localDateStr().slice(0, 7); n = m < cm || (cap && m === cm) ? countDays(from, to, workedDays()) : (n * wdSet()) / me.getDate(); }   // working days only: actual days, or a projection for a whole month
      return s + (n > 0 ? n * l.daily : 0);
    }, 0);
  };
  window.loanMonthCost = (m) => cost(m, true);
  window.loanPerWorkDay = () => cost(selectedMonth, false) / (Math.min(31, Math.max(1, parseInt(localStorage.getItem('stride_work_days'), 10) || 26)));

  const form = (l, title) => uiForm({ title, note: 'Isi potongan sehari ATAU tarikh tamat. Jika tarikh tamat diisi, potongan berhenti pada tarikh itu.', ok: 'Simpan', fields: [
    { id: 'name', label: 'Nama pelan (pilihan)', type: 'text', value: l.name || '', placeholder: 'cth: Pelan Okt' },
    { id: 'principal', label: 'Jumlah pembiayaan (RM)', type: 'number', step: '0.01', value: l.principal === undefined ? '' : l.principal },
    { id: 'start', label: 'Mula bayar', type: 'date', value: l.start || '' },
    { id: 'daily', label: 'Potongan sehari (RM)', type: 'number', step: '0.01', value: l.daily === undefined ? '' : l.daily },
    { id: 'remaining', label: 'Baki (RM)', type: 'number', step: '0.01', value: l.remaining === undefined ? '' : l.remaining },
    { id: 'asof', label: 'Baki setakat tarikh', type: 'date', value: l.asof || localDateStr() },
    { id: 'end', label: 'Tarikh tamat (pilihan)', type: 'date', value: l.end || '' }],
    validate: (v) => (!(parseFloat(v.daily) > 0) && !v.end ? 'Masukkan potongan sehari atau tarikh tamat.' : !(parseFloat(v.remaining) >= 0) ? 'Masukkan baki.' : !v.asof ? 'Pilih tarikh baki.' : v.end && v.end < v.asof ? 'Tarikh tamat mesti selepas tarikh baki.' : '') });
  window.addLoan = async () => { const r = await form({}, 'Tambah Pelan'); if (!r) return; loans.push(clean({ id: Date.now(), ...prep(r) })); refresh(); };
  window.editLoan = async (id) => { const l = loans.find((x) => x.id === id); if (!l) return; const r = await form(l, 'Edit Pelan'); if (!r) return; Object.assign(l, clean({ id: l.id, ...prep(r) })); refresh(); };
  window.deleteLoan = async (id) => { if (!(await uiConfirm('Padam pelan ini?', 'Padam'))) return; loans = loans.filter((x) => x.id !== id); refresh(); };

  window.renderLoans = function () {
    const sum = document.getElementById('loans-summary'), box = document.getElementById('loans-list'); if (!sum || !box) return;
    const live = loans.filter((l) => remNow(l) > 0), daily = live.reduce((s, l) => s + l.daily, 0), rem = live.reduce((s, l) => s + remNow(l), 0);
    set(sum, loans.length ? `<div class="flex justify-between"><span class="text-slate-400">Potongan sehari</span><strong class="text-amber-300">${RM(daily)}</strong></div>
      <div class="flex justify-between"><span class="text-slate-400">Baki keseluruhan</span><strong class="text-rose-300">${RM(rem)}</strong></div>
      <div class="flex justify-between"><span class="text-slate-400">Kos ansuran bulan ini</span><strong class="text-slate-200">${RM(cost(selectedMonth, true))}</strong></div>
      <div class="flex justify-between"><span class="text-slate-400">Cara potongan</span><button type="button" onclick="setLoanMode()" class="text-sky-400 underline">${mode() === 'worked' ? 'Hari bekerja sahaja' : 'Setiap hari kalendar'}</button></div>
      <button type="button" onclick="checkLoanStatement()" class="w-full mt-1 text-[11px] text-cyan-300 py-1.5 rounded-lg border border-slate-700 bg-slate-900">Semak dengan penyata Grab</button>
      <div class="text-[10px] text-slate-500 mt-1">Ditolak sekali sahaja dalam Untung sebenar. Masukkan pendapatan kasar SEBELUM potongan di borang harian supaya tidak dikira dua kali.</div>`
      : '<div class="text-slate-400">Belum ada pelan. Tekan Tambah Pelan.</div>');
    set(box, [...loans].sort((a, b) => remNow(b) - remNow(a)).map((l) => {
      const r = remNow(l), pct = l.principal > 0 ? Math.max(0, Math.min(100, (1 - r / l.principal) * 100)) : 0, f = finish(l), est = estFinish(l), note = l.end && r > 0 && est && Math.abs(est - D(l.end)) > 3 * DAY ? '<div class="text-[10px] text-amber-400">Anggaran daripada baki: ' + fmt(est) + '</div>' : '';
      return `<div class="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-xs space-y-1.5">
        <div class="flex justify-between"><strong class="text-slate-200">${esc(l.name || 'Pelan ' + RM(l.principal))}</strong><span class="text-amber-300">${RM(l.daily)}/hari</span></div>
        <div class="h-1.5 bg-slate-900 rounded-full overflow-hidden"><div class="h-1.5 bg-emerald-500" style="width:${pct.toFixed(0)}%"></div></div>
        <div class="flex justify-between text-[10px] text-slate-400"><span>Baki ${RM(r)}</span><span>${r <= 0 ? 'Selesai' : l.end ? 'Tamat ' + fmt(D(l.end)) : 'Siap ~' + fmt(f)}</span></div>
        ${note}<div class="flex gap-2 justify-end"><button type="button" onclick="editLoan(${l.id})" class="text-sky-400 px-2 py-1 bg-sky-950/50 rounded border border-sky-900/40">Edit</button><button type="button" onclick="deleteLoan(${l.id})" class="text-rose-400 px-2 py-1 bg-rose-950/50 rounded border border-rose-900/40">Padam</button></div></div>`;
    }).join(''));
  };

  window.setLoanMode = async () => {
    const r = await uiForm({ title: 'Cara potongan ansuran', note: 'Pilih mengikut penyata Grab anda.', ok: 'Simpan', fields: [{ id: 'm', label: 'Potongan dikira', type: 'select', options: [['calendar', 'Setiap hari kalendar'], ['worked', 'Hari bekerja sahaja']], value: mode() }] });
    if (r) { localStorage.setItem(MODE, r.m); refresh(); }
  };
  window.checkLoanStatement = async () => {
    const r = await uiForm({ title: 'Semak dengan penyata Grab', note: 'Masukkan jumlah ansuran GFin yang Grab potong dalam bulan ' + selectedMonth + ' (setakat hari ini).', ok: 'Semak', fields: [{ id: 'a', label: 'Jumlah dipotong (RM)', type: 'number', step: '0.01' }], validate: (v) => (parseFloat(v.a) >= 0 ? '' : 'Masukkan jumlah.') });
    if (!r) return;
    const keep = mode(), res = {};
    ['calendar', 'worked'].forEach((k) => { localStorage.setItem(MODE, k); res[k] = cost(selectedMonth, true); }); localStorage.setItem(MODE, keep);
    const a = parseFloat(r.a), best = Math.abs(res.calendar - a) <= Math.abs(res.worked - a) ? 'calendar' : 'worked', nm = { calendar: 'Setiap hari kalendar', worked: 'Hari bekerja sahaja' };
    const ok = await uiConfirm(`Penyata RM ${a.toFixed(2)} | Kalendar RM ${res.calendar.toFixed(2)} | Hari bekerja RM ${res.worked.toFixed(2)}. Paling hampir: ${nm[best]}.${best === keep ? '' : ' Guna cara ini?'}`, best === keep ? 'OK' : 'Guna');
    if (ok && best !== keep) { localStorage.setItem(MODE, best); refresh(); }
  };
})();
