// Stride: Belanja Diri / Harian (kept apart from vehicle costs and monthly bills)
(function () {
  const KEY = 'stride_personal';
  const CATS = [['makan', 'Makan', '🍚'], ['kopi', 'Kopi/Roti', '☕'], ['rokok', 'Rokok', '🚬'], ['lain', 'Lain-lain', '➕']];
  const RM = (n) => 'RM ' + (Number(n) || 0).toFixed(2);
  const clean = (e) => ({ id: Number(e.id) || Date.now(), date: /^\d{4}-\d{2}-\d{2}$/.test(e.date || '') ? e.date : localDateStr(),
    cat: CATS.some((c) => c[0] === e.cat) ? e.cat : 'lain', amount: Math.max(0, Number(e.amount) || 0), note: String(e.note || '').slice(0, 60) });
  let list = []; try { list = (JSON.parse(localStorage.getItem(KEY)) || []).map(clean); } catch (e) { list = []; }
  const save = () => localStorage.setItem(KEY, JSON.stringify(list));
  const refresh = () => { save(); if (typeof renderApp === 'function') renderApp(); else window.renderPersonal(); };
  const set = (el, h) => { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } };
  let limit = 10;

  const form = (e, title) => uiForm({ title, ok: 'Simpan', fields: [
    { id: 'amount', label: 'Jumlah (RM)', type: 'number', step: '0.01', value: e.amount === undefined ? '' : e.amount, placeholder: 'cth: 8.50' },
    { id: 'cat', label: 'Kategori', type: 'select', options: CATS.map((c) => [c[0], c[1]]), value: e.cat || 'makan' },
    { id: 'date', label: 'Tarikh', type: 'date', value: e.date || localDateStr() },
    { id: 'note', label: 'Catatan (pilihan)', type: 'text', value: e.note || '' }],
    validate: (v) => (!(parseFloat(v.amount) > 0) ? 'Masukkan jumlah lebih daripada 0.' : !v.date ? 'Pilih tarikh.' : '') });
  window.quickPersonal = async (cat) => { const r = await form({ cat }, 'Belanja Diri'); if (!r) return; list.unshift(clean({ id: Date.now(), ...r })); refresh(); };
  window.editPersonal = async (id) => { const e = list.find((x) => x.id === id); if (!e) return; const r = await form(e, 'Edit Belanja Diri'); if (!r) return; Object.assign(e, clean({ id: e.id, ...r })); refresh(); };
  window.deletePersonal = async (id) => { if (!(await uiConfirm('Padam belanja ini?', 'Padam'))) return; list = list.filter((x) => x.id !== id); refresh(); };
  window.morePersonal = () => { limit += 10; window.renderPersonal(); };

  window.renderPersonal = function () {
    const q = document.getElementById('personal-quick'); if (!q) return;
    set(q, CATS.map(([k, n, i]) => `<button type="button" onclick="quickPersonal('${k}')" class="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold py-2.5 rounded-xl border border-slate-700 transition">${i} ${n}</button>`).join(''));
    // everything below follows the selected month, the same month as the summary, chart and analysis
    const mo = list.filter((e) => e.date.startsWith(selectedMonth)), total = mo.reduce((s, e) => s + e.amount, 0);
    const by = CATS.map(([k, n]) => [n, mo.filter((e) => e.cat === k).reduce((s, e) => s + e.amount, 0)]);
    const today = list.filter((e) => e.date === localDateStr()).reduce((s, e) => s + e.amount, 0);
    const sum = document.getElementById('personal-sum');
    const old = document.getElementById('personal-month'); if (old) old.remove();
    if (sum && typeof histMonthBar === 'function') { const b = histMonthBar(); b.id = 'personal-month'; sum.parentNode.insertBefore(b, sum); }
    set(sum, `<div class="flex justify-between"><span class="text-slate-400">Jumlah bulan ini</span><strong class="text-rose-300">${RM(total)}</strong></div>
      <div class="text-[10px] text-slate-500 mt-1">${by.map(([n, v]) => `${n} ${RM(v)}${total > 0 ? ' (' + ((v / total) * 100).toFixed(0) + '%)' : ''}`).join(' · ')}</div>
      <div class="text-[10px] text-slate-500">Hari ini: ${RM(today)}</div>`);
    const rows = [...mo].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), shown = rows.slice(0, limit);
    set(document.getElementById('personal-list'), shown.map((e) => {
      const [, n, i] = CATS.find((c) => c[0] === e.cat) || CATS[3];
      return `<div class="flex items-center gap-2 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 text-xs"><div class="flex-1 min-w-0"><div class="text-slate-200 truncate">${i} ${n}${e.note ? ' - ' + esc(e.note) : ''}</div><div class="text-[10px] text-slate-500">${esc(e.date)}</div></div><span class="font-semibold text-rose-300 whitespace-nowrap">${RM(e.amount)}</span><button type="button" onclick="editPersonal(${e.id})" class="text-sky-400 px-2 py-1 bg-sky-950/50 rounded border border-sky-900/40">Edit</button><button type="button" onclick="deletePersonal(${e.id})" class="text-rose-400 px-2 py-1 bg-rose-950/50 rounded border border-rose-900/40">Padam</button></div>`;
    }).join('') + (rows.length > limit ? `<button type="button" onclick="morePersonal()" class="w-full mt-1 text-xs text-cyan-400 py-2 rounded-xl border border-slate-700 bg-slate-900">Papar lagi (${rows.length - limit} tinggal)</button>` : '') || '<div class="text-xs text-slate-500 text-center py-2">Belum ada belanja diri bulan ini.</div>');

    // summary card: personal spending is subtracted ONLY here, after Untung sebenar (never inside vehicle costs or bills)
    const card = document.querySelector('main').children[3]; let box = document.getElementById('personal-summary');
    if (card && !box) { box = document.createElement('div'); box.id = 'personal-summary'; box.className = 'bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-xs space-y-1 mt-3'; card.appendChild(box); }
    const real = Number(window.__realProfit) || 0;
    set(box, `<div class="flex justify-between"><span class="text-slate-400">Belanja Diri</span><strong class="text-rose-300">${RM(total)}</strong></div>
      <div class="text-[10px] text-slate-500">${by.map(([n, v]) => `${n} ${RM(v)}`).join(' · ')}</div>
      <div class="flex justify-between border-t border-slate-800 pt-1"><span class="text-slate-300">Baki Bersih Selepas Belanja Diri</span><strong class="${real - total >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${RM(real - total)}</strong></div>
      <div class="text-[10px] text-slate-500">= Untung sebenar ${RM(real)} − Belanja Diri ${RM(total)}. Belanja diri tidak masuk RM/KM, RM/Jam atau Untung Bersih.</div>`);
  };
})();
