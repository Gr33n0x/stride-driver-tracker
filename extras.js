// Stride extras: shift timer, daily bills meter, PIN lock, auto-backup switch
(function () {
  const $ = (id) => document.getElementById(id);
  const odoNow = () => Math.round(baseOdometer + records.reduce((s, r) => s + (Number(r.distance) || 0), 0));
  const TK = 'stride_shift', PH = 'stride_pin_hash';
  let shift = null; try { shift = JSON.parse(localStorage.getItem(TK)); } catch (e) {}

  // ---- shift timer ----
  function renderShift() {
    const box = $('shift-box'); if (!box) return;
    if (!shift) box.innerHTML = '<button type="button" id="shift-btn" class="w-full bg-sky-700/30 text-sky-300 text-sm font-semibold py-2.5 rounded-xl border border-sky-600/40">▶ Mula Kerja</button>';
    else { const m = Math.floor((Date.now() - shift.t) / 60000);
      box.innerHTML = `<div class="flex items-center gap-2"><div class="flex-1 text-xs text-slate-300">Sedang kerja: <strong class="text-cyan-300">${Math.floor(m / 60)}j ${m % 60}m</strong></div><button type="button" id="shift-btn" class="bg-rose-700/30 text-rose-300 text-sm font-semibold px-4 py-2.5 rounded-xl border border-rose-600/40">⏹ Tamat Kerja</button></div>`; }
    $('shift-btn').onclick = shift ? endShift : startShift;
  }
  function startShift() { shift = { t: Date.now(), odo: odoNow() }; localStorage.setItem(TK, JSON.stringify(shift)); renderShift(); uiToast('Shift bermula. Selamat bekerja!'); }
  async function endShift() {
    const r = await uiForm({ title: 'Tamat Kerja', note: 'Masukkan bacaan odometer sekarang.', ok: 'Tamat', fields: [{ id: 'o', label: 'Odometer tamat (KM)', type: 'number', value: odoNow() }],
      validate: (v) => (parseFloat(v.o) >= shift.odo ? '' : 'Odometer mesti sama atau lebih daripada odometer mula (' + shift.odo + ').') });
    if (!r) return;
    $('record-date').value = localDateStr(new Date(shift.t));
    setHoursField(Math.max(1, Math.round((Date.now() - shift.t) / 60000)) / 60);
    $('odo-start').value = shift.odo; $('odo-end').value = r.o; calcDistance();
    shift = null; localStorage.removeItem(TK); renderShift();
    const t = $('adv-toggle'); if (t && !t.dataset.open) t.click();
    window.scrollTo(0, 0); uiToast('Isi pendapatan, kemudian tekan Simpan Rekod.');
  }

  const put = (el, h) => { if (el.__h !== h) { el.__h = h; el.innerHTML = h; } };
  const pm = (m, d) => { const [y, mo] = m.split('-').map(Number), t = new Date(y, mo - 1 + d, 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; };
  const stat = (m) => {
    const rs = records.filter((r) => (r.date || '').startsWith(m) && !r.dayOff && (Number(r.income) > 0 || Number(r.distance) > 0));
    const sum = (a, f) => a.reduce((s, r) => s + (Number(r[f]) || 0), 0), wh = rs.filter((r) => Number(r.hours) > 0);
    return { days: rs.reduce((s, r) => s + (r.weekly ? 7 : 1), 0), cash: sum(rs, 'cash'), inc: sum(rs, 'income'), net: sum(rs, 'income') - sum(rs, 'totalExpenses'), hrs: sum(wh, 'hours'), incH: sum(wh, 'income'), fuel: sum(rs, 'fuel'), toll: sum(rs, 'toll'), oth: sum(rs, 'otherExpenses') };
  };
  const delta = (a, b) => (b > 0 ? ` (${a >= b ? '▲' : '▼'} ${Math.abs(((a - b) / b) * 100).toFixed(0)}%)` : '');

  // ---- insights (Ringkasan tab, under the chart) ----
  function renderInsights() {
    const sec = document.querySelector('main').children[4]; if (!sec) return;
    let box = $('insights-box');
    if (!box) { box = document.createElement('div'); box.id = 'insights-box'; box.className = 'mt-3 pt-3 border-t border-slate-800 space-y-1.5 text-xs'; sec.appendChild(box); }
    const a = stat(selectedMonth), b = stat(pm(selectedMonth, -1)), rows = [];
    if (a.cash > 0 && a.inc > 0) rows.push(`Tunai: <strong class="text-cyan-300">RM ${a.cash.toFixed(2)}</strong> (${((a.cash / a.inc) * 100).toFixed(0)}%) | E-wallet: RM ${(a.inc - a.cash).toFixed(2)}`);
    if (a.hrs > 0) rows.push(`Jam online bulan ini: <strong class="text-cyan-300">${fmtHM(a.hrs)}</strong> (${a.days} hari kerja)`);
    if (a.hrs > 0) rows.push(`RM/jam: <strong class="text-amber-300">RM ${(a.incH / a.hrs).toFixed(2)}</strong>${b.hrs > 0 ? delta(a.incH / a.hrs, b.incH / b.hrs) : ''}`);
    if (a.days > 0) rows.push(`Untung/hari kerja: <strong class="text-emerald-400">RM ${(a.net / a.days).toFixed(2)}</strong>${b.days > 0 ? delta(a.net / a.days, b.net / b.days) : ''}`);
    if (a.days > 0 && b.days > 0) {
      const c = [['Minyak', a.fuel / a.days, b.fuel / b.days], ['Tol', a.toll / a.days, b.toll / b.days], ['Lain-lain', a.oth / a.days, b.oth / b.days]]
        .filter((x) => x[2] > 0).sort((x, y) => Math.abs(y[1] / y[2] - 1) - Math.abs(x[1] / x[2] - 1))[0];
      if (c) rows.push(`Kos paling berubah: <strong class="text-rose-300">${c[0]}</strong> RM ${c[1].toFixed(2)}/hari${delta(c[1], c[2])}`);
    }
    const recent = records.filter((r) => (r.date || '').startsWith(selectedMonth) && !r.dayOff && !r.weekly && Number(r.income) > 0);
    const dw = {}; recent.forEach((r) => { const k = new Date(r.date + 'T00:00:00').getDay(); (dw[k] = dw[k] || []).push((Number(r.income) || 0) - (Number(r.totalExpenses) || 0)); });
    const rk = Object.entries(dw).filter(([, v]) => v.length >= 1).map(([k, v]) => [DOW[k], v.reduce((s, x) => s + x, 0) / v.length]).sort((x, y) => y[1] - x[1]);
    if (rk.length >= 2) rows.push(`Hari terbaik: <strong class="text-cyan-300">${rk[0][0]}</strong> (RM ${rk[0][1].toFixed(0)}) | Paling lemah: ${rk[rk.length - 1][0]} (RM ${rk[rk.length - 1][1].toFixed(0)})`);
    const pf = {}; recent.filter((r) => r.platform && Number(r.hours) > 0).forEach((r) => { const p = (pf[r.platform] = pf[r.platform] || [0, 0]); p[0] += Number(r.income) || 0; p[1] += Number(r.hours); });
    const pr = Object.entries(pf).filter(([, v]) => v[1] >= 2).sort((x, y) => y[1][0] / y[1][1] - x[1][0] / x[1][1]);
    if (pr.length >= 2) rows.push(`Platform terbaik: <strong class="text-cyan-300">${esc(pr[0][0])}</strong> RM ${(pr[0][1][0] / pr[0][1][1]).toFixed(2)}/jam`);
    put(box, '<div class="text-[11px] font-bold text-slate-400 uppercase">Analisis</div>' + (rows.length ? rows.map((r) => `<div class="text-slate-300">${r}</div>`).join('') : '<div class="text-slate-500">Belum cukup data. Isi jam online dan rekod beberapa hari.</div>'));
  }

  // ---- BUDI95 litres bar (under the BUDI95 status line) ----
  function renderBudiBar() {
    const st = $('budi-status'); if (!st) return;
    let b = $('budi-bar'); if (!b) { b = document.createElement('div'); b.id = 'budi-bar'; b.className = 'space-y-1'; st.insertAdjacentElement('afterend', b); }
    const km = records.filter((r) => (r.date || '').startsWith(selectedMonth)).reduce((s, r) => s + (Number(r.distance) || 0), 0);
    const quota = km >= 5000 ? 800 : km >= 2000 ? 600 : 200;
    const l = window.monthLitres ? monthLitres() : 0;
    const price = parseFloat(localStorage.getItem('stride_ron95_price')) || 0;
    const sav = price > 1.99 ? `<div class="text-[11px] text-emerald-400">Jimat bulan ini: RM ${(l * (price - 1.99)).toFixed(2)} <button type="button" onclick="setRonPrice()" class="underline text-sky-400 text-[10px]">tukar harga</button></div>` : '<button type="button" onclick="setRonPrice()" class="text-[11px] underline text-sky-400">Tetapkan harga RON95 biasa untuk kira jimat</button>';
    put(b, `<div class="h-2 bg-slate-900 rounded-full overflow-hidden"><div class="h-2 ${l > quota ? 'bg-rose-500' : 'bg-emerald-500'}" style="width:${Math.min(100, (l / quota) * 100).toFixed(0)}%"></div></div><div class="text-[10px] text-slate-400">Minyak direkod ${l.toFixed(1)} L daripada kuota ${quota} L</div>${sav}`);
  }

  // ---- last backup time (Data tab) ----
  function renderBackupLine() {
    const p = $('last-backup-line'); if (!p) return;
    const t = Date.parse(localStorage.getItem('stride_drive_last_backup') || ''), old = isNaN(t) || Date.now() - t > 7 * 864e5;
    const txt = isNaN(t) ? 'Belum pernah backup' : 'Backup terakhir: ' + new Date(t).toLocaleString('ms-MY');
    p.className = 'text-[11px] text-center ' + (old && records.length > 0 ? 'text-rose-400' : 'text-slate-400');
    if (p.textContent !== txt) p.textContent = txt;
  }

  // ---- daily bills meter (shown under the daily target) ----
  window.renderExtras = function () {
    const sec = document.querySelector('main').children[1]; if (!sec) return;
    let p = $('breakeven-line');
    if (!p) { p = document.createElement('p'); p.id = 'breakeven-line'; p.className = 'text-[11px] text-cyan-300 leading-snug'; sec.appendChild(p); }
    const need = (typeof billsPerDay === 'function' ? billsPerDay() : 0) + (typeof loanPerWorkDay === 'function' ? loanPerWorkDay() : 0), today = localDateStr();
    const net = records.filter((r) => r.date === today).reduce((s, r) => s + (Number(r.income) || 0) - (Number(r.totalExpenses) || 0), 0);
    const t = need > 0 ? `Bil & ansuran sehari RM ${need.toFixed(2)} | Untung hari ini RM ${net.toFixed(2)} | ${net >= need ? 'Bil hari ini sudah ditutup ✓' : 'Baki RM ' + (need - net).toFixed(2)}` : '';
    if (p.__ms !== t) { p.__ms = t; p.textContent = t; }
    renderShift(); renderBackupLine(); renderInsights(); renderBudiBar();
  };

  // ---- PIN lock (privacy screen, not encryption) ----
  const hash = async (p) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('stride:' + p)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  function lock() {
    if (!localStorage.getItem(PH) || $('pin-lock')) return;
    const o = document.createElement('div'); o.id = 'pin-lock'; o.className = 'fixed inset-0 z-[70] bg-slate-950 flex flex-col items-center justify-center gap-3 p-6';
    o.innerHTML = '<div class="text-lg font-bold text-slate-100">Stride dikunci</div><input id="pin-in" type="password" inputmode="numeric" maxlength="8" placeholder="PIN" class="w-40 text-center bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-100 text-lg"><p id="pin-err" class="text-[11px] text-rose-400 min-h-[1rem]"></p>';
    document.body.appendChild(o); const i = $('pin-in'); i.focus();
    i.oninput = async () => { if ((await hash(i.value)) === localStorage.getItem(PH)) o.remove(); };
    i.onchange = () => { if ($('pin-lock')) { $('pin-err').textContent = 'PIN salah'; i.value = ''; } };
  }
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 120000) lock(); });
  lock();
  async function togglePin() {
    if (localStorage.getItem(PH)) { if (await uiConfirm('Buang kunci PIN?', 'Buang')) { localStorage.removeItem(PH); refreshBtns(); } return; }
    const r = await uiForm({ title: 'Tetapkan PIN', note: '4 hingga 8 digit. Ini hanya skrin privasi, bukan penyulitan.', ok: 'Simpan', fields: [{ id: 'p', label: 'PIN', type: 'number' }],
      validate: (v) => (/^\d{4,8}$/.test(v.p) ? '' : 'PIN mesti 4 hingga 8 digit.') });
    if (r) { localStorage.setItem(PH, await hash(r.p)); refreshBtns(); uiToast('PIN ditetapkan.'); }
  }
  function toggleAuto() {
    const on = localStorage.getItem('stride_auto_backup') !== '1'; localStorage.setItem('stride_auto_backup', on ? '1' : '0'); refreshBtns();
    if (on) uiToast('Auto-backup hidup. Tekan Backup ke Drive sekali untuk log masuk.');
  }
  function refreshBtns() {
    if ($('pin-btn')) $('pin-btn').textContent = localStorage.getItem(PH) ? '🔒 PIN: Hidup' : '🔓 PIN: Mati';
    if ($('auto-btn')) $('auto-btn').textContent = localStorage.getItem('stride_auto_backup') === '1' ? '☁️ Auto-backup: Hidup' : '☁️ Auto-backup: Mati';
  }

  document.addEventListener('DOMContentLoaded', () => {
    const main = document.querySelector('main');
    const form = main.children[5], box = document.createElement('div'); box.id = 'shift-box'; box.className = 'mb-3'; form.insertBefore(box, form.firstChild);
    const data = main.children[9], d = document.createElement('div'), cls = 'text-xs font-semibold py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-slate-200';
    d.className = 'grid grid-cols-2 gap-2 pt-3 border-t border-slate-800';
    d.innerHTML = `<button type="button" id="pin-btn" class="${cls}"></button><button type="button" id="auto-btn" class="${cls}"></button>`;
    const mb = document.createElement('div'); mb.className = 'pt-3'; mb.innerHTML = `<button type="button" id="merge-btn" class="w-full ${cls}">📥 Gabung data lama (JSON)</button><input type="file" id="merge-file" accept=".json,application/json" class="hidden">`; data.appendChild(mb);
    $('merge-btn').onclick = () => $('merge-file').click(); $('merge-file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) mergeOld(f); };
    data.appendChild(d); const bl = document.createElement('p'); bl.id = 'last-backup-line'; data.appendChild(bl); $('pin-btn').onclick = togglePin; $('auto-btn').onclick = toggleAuto;
    refreshBtns(); renderShift(); renderExtras();
    const act = new URLSearchParams(location.search).get('action');
    if (act) { if (window.showTab) showTab('today'); if (act === 'shift' && !shift) startShift(); if (act === 'add') { const f = $('income'); (f || $('tracker-form')).scrollIntoView(); if (f) f.focus(); } history.replaceState(null, '', location.pathname); } setInterval(() => { if (shift) renderShift(); }, 30000);
  });

  window.setRonPrice = async () => {
    const r = await uiForm({ title: 'Harga RON95 biasa', note: 'Harga tanpa subsidi sekarang (RM seliter). Subsidi BUDI95 dikira pada RM1.99/L.', ok: 'Simpan',
      fields: [{ id: 'p', label: 'Harga RON95 biasa (RM/L)', type: 'number', step: '0.01', value: localStorage.getItem('stride_ron95_price') || '' }],
      validate: (v) => (parseFloat(v.p) > 1.99 ? '' : 'Masukkan harga lebih daripada 1.99.') });
    if (r) { localStorage.setItem('stride_ron95_price', parseFloat(r.p)); renderExtras(); }
  };

  // ---- merge old data (adds records; never replaces or deletes what you already have) ----
  async function mergeOld(file) {
    let j; try { j = JSON.parse(await file.text()); } catch (e) { uiToast('Fail tidak sah.', true); return; }
    const okd = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
    const rec = (Array.isArray(j.records) ? j.records : []).filter((r) => okd(r.date) && Number.isFinite(Number(r.income)));
    const per = (Array.isArray(j.personal) ? j.personal : []).filter((p) => okd(p.date) && Number(p.amount) > 0);
    let curR = [], curP = []; try { curR = JSON.parse(localStorage.getItem('stride_records')) || []; curP = JSON.parse(localStorage.getItem('stride_personal')) || []; } catch (e) {}
    const kR = new Set(curR.map((r) => r.date + '|' + (r.weekly ? 'w' : 'd'))), kP = new Set(curP.map((p) => [p.date, p.cat, p.amount].join('|')));
    const newR0 = rec.filter((r) => !kR.has(r.date + '|' + (r.weekly ? 'w' : 'd')));
    // a weekly record is skipped when you already have daily logs inside that week (prevents double counting)
    const cover = (r) => r.weekly && r.weekStart && curR.some((x) => !x.weekly && x.date >= r.weekStart && x.date <= r.date);
    const skipDates = new Set(newR0.filter(cover).map((r) => r.date)), newR = newR0.filter((r) => !cover(r)), skipped = skipDates.size;
    const newP = per.filter((p) => !kP.has([p.date, p.cat, p.amount].join('|')) && !skipDates.has(p.date));
    if (!newR.length && !newP.length) { uiToast('Tiada data baharu. Semuanya sudah ada.', true); return; }
    const sum = (a, f) => a.reduce((s, x) => s + (Number(x[f]) || 0), 0).toFixed(2);
    if (!(await uiConfirm(`Gabung ${newR.length} rekod (pendapatan RM ${sum(newR, 'income')}) dan ${newP.length} belanja makan (RM ${sum(newP, 'amount')}), termasuk loan kereta RM ${sum(newR, 'loanDeduct')}? Data sedia ada tidak diubah.${skipped ? ' ' + skipped + ' minggu dilangkau kerana bertindih dengan log harian.' : ''}`, 'Gabung'))) return;
    const ids = new Set(curR.map((r) => r.id)), idp = new Set(curP.map((p) => p.id));
    newR.forEach((r) => { while (ids.has(r.id)) r.id += 1; ids.add(r.id); }); newP.forEach((p) => { while (idp.has(p.id)) p.id += 1; idp.add(p.id); });
    localStorage.setItem('stride_records', JSON.stringify([...curR, ...newR])); localStorage.setItem('stride_personal', JSON.stringify([...curP, ...newP]));
    uiToast('Berjaya digabung. Aplikasi dimuat semula.'); setTimeout(() => location.reload(), 1200);
  }
})();
