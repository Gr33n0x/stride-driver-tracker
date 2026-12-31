// Stride: auto litres, CR card, hide amounts
(function () {
  const J = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const paid = () => parseFloat(localStorage.getItem('stride_pump_price')) || 1.99;
  // each daily entry keeps the price it was first counted at
  window.monthLitres = function () {
    const map = J('stride_litre_price'); let changed = false;
    const logs = fuelRecords.filter((f) => (f.date || '').startsWith(selectedMonth)), logged = new Set(logs.map((f) => f.date));
    let l = logs.reduce((s, f) => s + (Number(f.litres) || 0), 0);
    records.forEach((r) => {
      if (!(r.date || '').startsWith(selectedMonth) || !(Number(r.fuel) > 0) || logged.has(r.date)) return;
      if (!map[r.id]) { map[r.id] = paid(); changed = true; }
      l += Number(r.fuel) / map[r.id];
    });
    if (changed) localStorage.setItem('stride_litre_price', JSON.stringify(map));
    return l;
  };
  window.setPumpPrice = async () => {
    const r = await uiForm({ title: 'Harga minyak yang anda bayar', note: 'Untuk rekod baharu. Rekod lama kekal.', ok: 'Simpan', fields: [{ id: 'p', label: 'RM seliter', type: 'number', step: '0.01', value: paid() }], validate: (v) => (parseFloat(v.p) > 0 ? '' : 'Masukkan harga.') });
    if (r) { localStorage.setItem('stride_pump_price', parseFloat(r.p)); renderApp(); }
  };
  window.setCR = async () => {
    const c = J('stride_cr');
    const r = await uiForm({ title: 'Cancellation rate', note: 'Salin daripada app Grab Driver.', ok: 'Simpan', fields: [
      { id: 'rate', label: 'CR sekarang (%)', type: 'number', step: '0.1', value: c.rate === undefined ? '' : c.rate },
      { id: 'limit', label: 'Had amaran saya (%)', type: 'number', step: '0.1', value: c.limit === undefined ? '' : c.limit }],
      validate: (v) => (parseFloat(v.rate) >= 0 && parseFloat(v.limit) > 0 ? '' : 'Isi kedua-dua nilai.') });
    if (r) { localStorage.setItem('stride_cr', JSON.stringify({ rate: parseFloat(r.rate), limit: parseFloat(r.limit), date: localDateStr() })); draw(); }
  };
  function draw() {
    const sec = document.querySelector('main').children[1];
    let el = document.getElementById('cr-card');
    if (!el) { el = document.createElement('div'); el.id = 'cr-card'; el.className = 'mt-3 pt-3 border-t border-slate-800 text-xs'; sec.appendChild(el); }
    const c = J('stride_cr'), has = c.rate !== undefined, high = has && c.rate >= c.limit;
    el.innerHTML = `<button type="button" onclick="setCR()" class="w-full text-left ${high ? 'text-rose-400' : 'text-slate-200'}">${has ? `${high ? '⚠️ ' : ''}CR ${Number(c.rate)}% (had ${Number(c.limit)}%), dikemas kini ${esc(c.date)}` : 'Rekod cancellation rate (CR)'}</button><button type="button" onclick="setPumpPrice()" class="underline text-sky-400">Harga minyak dibayar: RM ${paid().toFixed(2)}/L</button>`;
  }
  const hide = (on) => { document.body.classList.toggle('hide-rm', on); localStorage.setItem('hide_rm', on ? '1' : '0'); document.getElementById('hide-btn').textContent = on ? '🙈 Tunjuk jumlah' : '👁 Sembunyi jumlah'; };
  const b = document.createElement('button'); b.id = 'hide-btn'; b.type = 'button'; b.className = 'text-xs text-sky-400';
  b.onclick = () => hide(!document.body.classList.contains('hide-rm'));
  document.querySelector('header').appendChild(b); hide(localStorage.getItem('hide_rm') === '1');
  const old = window.renderExtras;
  window.renderExtras = function () { if (old) old(); draw(); };
  renderApp();
})();
