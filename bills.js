// Stride: monthly bills & expenses (Bil tab)
(function () {
  const KEY = 'stride_bills', PAID = 'stride_bills_paid', WD = 'stride_work_days';
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } };
  const TYPES = [['tetap', 'Tetap'], ['tambahan', 'Tambahan'], ['simpanan', 'Simpanan']];
  const RM = (n) => 'RM ' + (Number(n) || 0).toFixed(2);
  const clean = (b) => {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : '';
    return { id: Number(b.id) || Date.now(), name: String(b.name || '').slice(0, 60), amount: Math.max(0, Number(b.amount) || 0),
      type: ['tetap', 'tambahan', 'simpanan'].includes(b.type) ? b.type : 'tetap',
      due: date ? parseInt(date.slice(8), 10) : Math.min(31, Math.max(0, parseInt(b.due, 10) || 0)), date, repeat: b.repeat !== false,
      month: /^\d{4}-\d{2}$/.test(b.month || '') ? b.month : (date && b.month === undefined ? date.slice(0, 7) : '') };
  };
  // a bill with no date shows every month; with a date it starts that month (repeat) or shows only that month
  const active = (b, m) => (!b.month ? true : b.repeat ? m >= b.month : m === b.month);
  const legacyDate = (due) => `${selectedMonth}-${String(Math.min(due, new Date(+selectedMonth.slice(0, 4), +selectedMonth.slice(5, 7), 0).getDate())).padStart(2, '0')}`;
  let bills = load(KEY, []).map(clean), paid = load(PAID, {});
  const save = () => { localStorage.setItem(KEY, JSON.stringify(bills)); localStorage.setItem(PAID, JSON.stringify(paid)); };
  const refresh = () => { save(); if (typeof renderApp === 'function') renderApp(); else window.renderBills(); };
  const workDays = () => Math.min(31, Math.max(1, parseInt(localStorage.getItem(WD), 10) || 26));
  window.billsTotal = (m) => bills.filter((b) => active(b, m || selectedMonth)).reduce((s, b) => s + b.amount, 0);
  window.billsPerDay = () => window.billsTotal() / workDays();
  window.billsYear = (y) => Array.from({ length: 12 }, (_, i) => window.billsTotal(`${y}-${String(i + 1).padStart(2, '0')}`)).reduce((a, b) => a + b, 0);

  function status(b, isPaid) {
    const cur = localDateStr().slice(0, 7);
    if (isPaid) return ['Dibayar', 'text-emerald-400'];
    if (selectedMonth < cur) return ['Belum dibayar', 'text-rose-400'];
    if (!b.due) return ['', ''];
    const ym = (x) => +x.slice(0, 4) * 12 + +x.slice(5, 7);
    const off = b.date && b.month ? Math.max(0, ym(b.date) - ym(b.month)) : 0;   // due date may fall in the month after the bill month
    const y = +selectedMonth.slice(0, 4), mo = +selectedMonth.slice(5, 7) - 1 + off;
    const day = Math.min(b.due, new Date(y, mo + 1, 0).getDate()), D = new Date(y, mo, day), t = new Date();
    const d = Math.round((D - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
    const lbl = `${String(day).padStart(2, '0')}/${String(D.getMonth() + 1).padStart(2, '0')}`;
    if (d < 0) return [`LEWAT ${-d} hari`, 'text-rose-400'];
    if (d === 0) return ['Bayar hari ini', 'text-amber-400'];
    if (d <= 3) return [`Baki ${d} hari (bayar pada ${lbl})`, 'text-amber-400'];
    return [`Bayar pada ${lbl}`, 'text-slate-500'];
  }

  window.renderBills = function () {
    const box = document.getElementById('bills-list'), sum = document.getElementById('bills-summary');
    if (!box || !sum) return;
    const total = window.billsTotal(), pd = paid[selectedMonth] || [];
    const paidAmt = bills.filter((b) => active(b, selectedMonth) && pd.includes(b.id)).reduce((s, b) => s + b.amount, 0);
    const profit = records.filter((r) => (r.date || '').startsWith(selectedMonth)).reduce((s, r) => s + (Number(r.income) || 0) - (Number(r.totalExpenses) || 0), 0);
    const pct = total > 0 ? Math.max(0, Math.min(100, (profit / total) * 100)) : 0;
    sum.innerHTML = total > 0
      ? `<div class="bg-slate-950/60 p-3 rounded-xl border border-slate-800 space-y-2 text-xs">
          <div class="flex justify-between"><span class="text-slate-400">Jumlah bil</span><strong class="text-amber-300">${RM(total)}</strong></div>
          <div class="flex justify-between"><span class="text-slate-400">Dibayar</span><span class="text-emerald-400">${RM(paidAmt)} / ${RM(total)}</span></div>
          <div class="text-cyan-300 font-semibold">Perlu ${RM(total / workDays())} sehari (${workDays()} hari bekerja)
            <button type="button" onclick="setWorkDays()" class="text-[10px] text-sky-400 underline ml-1">Tukar hari bekerja</button></div>
          <div class="h-2 bg-slate-900 rounded-full overflow-hidden"><div class="h-2 bg-cyan-500" style="width:${pct.toFixed(0)}%"></div></div>
          <div class="text-[10px] text-slate-400">Untung Grab bulan ini ${RM(profit)} daripada ${RM(total)} (${pct.toFixed(0)}%)</div></div>`
      : '<p class="text-xs text-slate-400">Belum ada bil. Tekan Tambah Bil atau Tampal Nota.</p>';
    if (typeof histMonthBar === 'function') sum.insertBefore(histMonthBar(), sum.firstChild);
    box.innerHTML = TYPES.map(([t, label]) => {
      const items = bills.filter((b) => b.type === t && active(b, selectedMonth)).sort((a, b) => (a.due || 99) - (b.due || 99) || a.name.localeCompare(b.name));
      if (!items.length) return '';
      const rows = items.map((b) => {
        const p = pd.includes(b.id), [st, cls] = status(b, p);
        return `<div class="flex items-center gap-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 text-xs">
          <input type="checkbox" ${p ? 'checked' : ''} onchange="toggleBillPaid(${b.id})" class="w-5 h-5 accent-emerald-500 shrink-0">
          <div class="flex-1 min-w-0"><div class="text-slate-200 truncate ${p ? 'line-through opacity-60' : ''}">${esc(b.name)}</div><div class="text-[10px] ${cls}">${st}</div></div>
          <span class="font-semibold text-amber-300 whitespace-nowrap">${RM(b.amount)}</span>
          <button type="button" onclick="editBill(${b.id})" class="text-sky-400 px-2 py-1 bg-sky-950/50 rounded border border-sky-900/40">Edit</button>
          <button type="button" onclick="deleteBill(${b.id})" class="text-rose-400 px-2 py-1 bg-rose-950/50 rounded border border-rose-900/40">Padam</button></div>`;
      }).join('');
      return `<div class="space-y-1.5"><div class="flex justify-between text-[11px] text-slate-400 font-bold uppercase"><span>${label}</span><span>${RM(items.reduce((s, b) => s + b.amount, 0))}</span></div>${rows}</div>`;
    }).join('');
  };

  const form = (b, title) => uiForm({ title, note: 'Tarikh bayar boleh jatuh pada bulan depan. Kosongkan jika tiada.', ok: 'Simpan', fields: [
    { id: 'name', label: 'Nama bil', type: 'text', value: b.name || '', placeholder: 'cth: Umobile' },
    { id: 'amount', label: 'Jumlah (RM)', type: 'number', step: '0.01', value: b.amount === undefined ? '' : b.amount },
    { id: 'type', label: 'Jenis', type: 'select', options: TYPES, value: b.type || 'tetap' },
    { id: 'month', label: 'Untuk bulan (bil dikira dalam bulan ini)', type: 'month', value: b.id ? (b.month || '') : selectedMonth },
    { id: 'date', label: 'Tarikh bayar (DD/MM/TTTT)', type: 'date', value: b.date || (b.due ? legacyDate(b.due) : '') },
    { id: 'repeat', label: 'Ulang setiap bulan?', type: 'select', options: [['1', 'Ya, setiap bulan'], ['0', 'Tidak, bulan itu sahaja']], value: b.repeat === false ? '0' : '1' }],
    validate: (v) => (!v.name.trim() ? 'Masukkan nama bil.' : !(parseFloat(v.amount) >= 0) ? 'Masukkan jumlah.' : (v.repeat === '0' && !v.month) ? 'Pilih bulan untuk bil sekali sahaja.' : '') });

  window.addBill = async () => { const r = await form({}, 'Tambah Bil'); if (!r) return; const dup = bills.some((x) => x.name.trim().toLowerCase() === r.name.trim().toLowerCase() && Math.abs(x.amount - parseFloat(r.amount)) < 0.005);
    if (dup && !(await uiConfirm('Bil dengan nama dan jumlah yang sama sudah ada. Tambah juga?', 'Tambah juga'))) return;
    bills.push(clean({ id: Date.now(), ...r, repeat: r.repeat !== '0' })); refresh(); };
  window.editBill = async (id) => { const b = bills.find((x) => x.id === id); if (!b) return; const r = await form(b, 'Edit Bil'); if (!r) return; Object.assign(b, clean({ id: b.id, ...r, repeat: r.repeat !== '0' })); refresh(); };
  window.deleteBill = async (id) => {
    if (!(await uiConfirm('Padam bil ini?', 'Padam'))) return;
    bills = bills.filter((x) => x.id !== id); Object.keys(paid).forEach((m) => (paid[m] = paid[m].filter((i) => i !== id))); refresh();
  };
  window.toggleBillPaid = (id) => { const a = paid[selectedMonth] || (paid[selectedMonth] = []); const i = a.indexOf(id); if (i >= 0) a.splice(i, 1); else a.push(id); refresh(); };
  window.setWorkDays = async () => {
    const r = await uiForm({ title: 'Hari bekerja sebulan', ok: 'Simpan', fields: [{ id: 'd', label: 'Hari bekerja (1-31)', type: 'number', step: '1', value: workDays() }],
      validate: (v) => (parseInt(v.d, 10) >= 1 && parseInt(v.d, 10) <= 31 ? '' : 'Masukkan 1 hingga 31.') });
    if (r) { localStorage.setItem(WD, parseInt(r.d, 10)); refresh(); }
  };

  function parseNote(text) {
    const out = []; let type = 'tetap';
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/^[\s•*\-–·\d.)]+/, '').trim(); if (!line) continue;
      if (/operasi/i.test(line)) break;
      if (/^jumlah|nota|÷|keseluruhan/i.test(line)) continue;
      if (/tambahan/i.test(line) && !/RM/i.test(line)) { type = 'tambahan'; continue; }
      const nums = [...line.matchAll(/RM\s*([\d,]+(?:\.\d+)?)/gi)].map((m) => parseFloat(m[1].replace(/,/g, '')));
      if (!nums.length) continue;
      const name = line.split(/\s[-–]\s|\sRM/i)[0].replace(/[:\-–]+$/, '').trim(); if (!name) continue;
      const dm = line.match(/(?:dateline|tarikh akhir|tarikh|due)[^\d]{0,6}(\d{1,2})/i);
      out.push(clean({ id: Date.now() + out.length, name, amount: /=/.test(line) ? nums[nums.length - 1] : nums[0],
        type: /saving|simpan|invest/i.test(name) ? 'simpanan' : type, due: dm ? dm[1] : 0 }));
    }
    return out;
  }
  window.parseBillNote = parseNote;
  window.importBills = async () => {
    const r = await uiForm({ title: 'Tampal Nota', note: 'Satu bil setiap baris, cth: Umobile - RM 135.70', ok: 'Semak', fields: [{ id: 't', label: 'Tampal nota anda di sini', type: 'textarea' }],
      validate: (v) => (v.t.trim() ? '' : 'Tampal nota dahulu.') });
    if (!r) return;
    const have = new Set(bills.map((b) => b.name.toLowerCase()));
    const found = parseNote(r.t).filter((b) => !have.has(b.name.toLowerCase()));
    if (!found.length) { uiToast('Tiada bil baharu dijumpai.', true); return; }
    if (!(await uiConfirm(`Jumpa ${found.length} bil (jumlah ${RM(found.reduce((s, b) => s + b.amount, 0))}). Tambah semua?`, 'Tambah'))) return;
    bills.push(...found); refresh();
  };

  window.billReminders = function () {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z', ev = [];
    const ym = (x) => +x.slice(0, 4) * 12 + +x.slice(5, 7);
    bills.filter((b) => active(b, selectedMonth) && b.due).forEach((b) => {
      const off = b.date && b.month ? Math.max(0, ym(b.date) - ym(b.month)) : 0, y = +selectedMonth.slice(0, 4), mo = +selectedMonth.slice(5, 7) - 1 + off;
      const day = Math.min(b.due, new Date(y, mo + 1, 0).getDate()), D = new Date(y, mo, day);
      const ds = `${D.getFullYear()}${String(D.getMonth() + 1).padStart(2, '0')}${String(day).padStart(2, '0')}`;
      const nm = b.name.replace(/[\r\n]+/g, ' ').replace(/([,;\\])/g, '\\$1'), al = (n) => ['BEGIN:VALARM', `TRIGGER:-P${n}D`, 'ACTION:DISPLAY', `DESCRIPTION:${nm} RM ${b.amount.toFixed(2)} dalam ${n} hari`, 'END:VALARM'];
      ev.push(['BEGIN:VEVENT', `UID:stride-bill-${b.id}-${ds}@stride`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ds}`,
        ...(b.repeat ? [`RRULE:FREQ=MONTHLY;BYMONTHDAY=${b.due > 28 ? -1 : b.due}`] : []), `SUMMARY:Bayar ${nm} RM ${b.amount.toFixed(2)}`, ...al(3), ...al(1), 'END:VEVENT'].join('\r\n'));
    });
    if (!ev.length) { uiToast('Tiada bil dengan tarikh bayar untuk bulan ini.', true); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stride//Bil//EN', ...ev, 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' }));
    a.download = 'stride-bil.ics'; document.body.appendChild(a); a.click(); a.remove();
  };
})();
