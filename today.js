// Stride: "Berapa lagi hari ini?" card inside the daily target section
(function () {
  const RM = (n) => 'RM ' + n.toFixed(2);
  const net = (r) => (Number(r.income) || 0) - (Number(r.totalExpenses) || 0);
  function draw() {
    const sec = document.querySelector('main').children[1]; if (!sec) return;
    let box = document.getElementById('today-left');
    if (!box) { box = document.createElement('div'); box.id = 'today-left'; box.className = 'mt-3 pt-3 border-t border-slate-800 text-center'; sec.appendChild(box); }
    const days = Math.min(31, Math.max(1, parseInt(localStorage.getItem('stride_work_days'), 10) || 26));
    const fixed = (Number(localStorage.getItem('stride_fixed_monthly')) || 0) / days;
    const need = (window.billsPerDay ? billsPerDay() : 0) + (window.loanPerWorkDay ? loanPerWorkDay() : 0) + fixed;
    if (!(need > 0)) { box.innerHTML = ''; return; }
    const got = records.filter((r) => r.date === localDateStr()).reduce((s, r) => s + net(r) - 0.05 * (Number(r.distance) || 0), 0);
    const left = need - got;
    if (left <= 0.005) {
      box.innerHTML = `<div class="text-2xl font-extrabold text-emerald-400">Sudah cukup ✓</div><div class="text-xs text-slate-400">Lebih ${RM(Math.max(0, -left))} daripada bil, ansuran, kos tetap & tabung hari ini</div>`;
      return;
    }
    const t = records.filter((r) => Number(r.trips) > 0);
    const trips = t.reduce((s, r) => s + Number(r.trips), 0), avg = trips ? t.reduce((s, r) => s + net(r), 0) / trips : 0;
    const hint = avg > 0 ? `Lebih kurang ${Math.ceil(left / avg)} trip lagi (purata untung ${RM(avg)} setrip)` : 'Isi Jumlah Trip dalam rekod untuk anggaran trip';
    box.innerHTML = `<div class="text-xs text-slate-400">Berapa lagi hari ini?</div><div class="text-3xl font-extrabold text-amber-300">${RM(left)}</div><div class="text-xs text-slate-400">${hint}</div>`;
  }
  const old = window.renderExtras;
  window.renderExtras = function () { if (old) old(); draw(); };
  draw();
})();
