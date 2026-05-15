const STORAGE_KEY = 'money-diary:v1';
const BUDGET_KEY = 'money-diary:budget';

const state = {
  entries: loadEntries(),
  budget: Number(localStorage.getItem(BUDGET_KEY)) || 0,
  filter: { from: '', to: '', type: '', category: '', keyword: '' },
  sort: 'date-desc',
};

let chartCategory = null;
let chartTrend = null;

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function fmt(n) {
  return Number(n).toLocaleString('ko-KR');
}

function monthKey(dateStr) {
  return dateStr.slice(0, 7);
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function getFiltered() {
  const { from, to, type, category, keyword } = state.filter;
  let rows = state.entries.filter(e => {
    if (from && e.date < from) return false;
    if (to && e.date > to) return false;
    if (type && e.type !== type) return false;
    if (category && e.category !== category) return false;
    if (keyword && !(e.memo || '').toLowerCase().includes(keyword.toLowerCase())) return false;
    return true;
  });
  const [k, dir] = state.sort.split('-');
  rows.sort((a, b) => {
    const av = k === 'amount' ? a.amount : a.date;
    const bv = k === 'amount' ? b.amount : b.date;
    if (av < bv) return dir === 'asc' ? -1 : 1;
    if (av > bv) return dir === 'asc' ? 1 : -1;
    return 0;
  });
  return rows;
}

function renderSummary(rows) {
  let income = 0, expense = 0;
  for (const e of rows) {
    if (e.type === 'income') income += e.amount;
    else expense += e.amount;
  }
  document.getElementById('sumIncome').textContent = fmt(income) + '원';
  document.getElementById('sumExpense').textContent = fmt(expense) + '원';
  document.getElementById('sumBalance').textContent = fmt(income - expense) + '원';
  document.getElementById('sumCount').textContent = rows.length + '건';
}

function renderTable(rows) {
  const tbody = document.querySelector('#entryTable tbody');
  const empty = document.getElementById('emptyMsg');
  tbody.innerHTML = '';
  if (rows.length === 0) {
    empty.style.display = 'block';
    document.getElementById('entryTable').style.display = 'none';
    return;
  }
  empty.style.display = 'none';
  document.getElementById('entryTable').style.display = '';
  for (const e of rows) {
    const tr = document.createElement('tr');
    const sign = e.type === 'expense' ? '-' : '+';
    tr.innerHTML = `
      <td>${e.date}</td>
      <td><span class="tag">${e.type === 'expense' ? '지출' : '수입'}</span></td>
      <td>${escapeHtml(e.category)}</td>
      <td class="amount-${e.type}">${sign}${fmt(e.amount)}원</td>
      <td>${escapeHtml(e.memo || '')}</td>
      <td><button class="btn-del" data-id="${e.id}" title="삭제">삭제</button></td>
    `;
    tbody.appendChild(tr);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function renderCategoryOptions() {
  const cats = [...new Set(state.entries.map(e => e.category))].sort();
  const datalist = document.getElementById('categoryList');
  datalist.innerHTML = cats.map(c => `<option value="${escapeHtml(c)}"></option>`).join('');
  const sel = document.getElementById('filterCategory');
  const current = sel.value;
  sel.innerHTML = '<option value="">카테고리 전체</option>' +
    cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  sel.value = current;
}

function renderBudget() {
  const month = currentMonth();
  const spent = state.entries
    .filter(e => e.type === 'expense' && monthKey(e.date) === month)
    .reduce((a, e) => a + e.amount, 0);
  const bar = document.getElementById('budgetBar');
  const status = document.getElementById('budgetStatus');
  document.getElementById('budgetInput').value = state.budget || '';

  if (!state.budget) {
    bar.style.width = '0%';
    status.textContent = '예산이 설정되지 않았어요.';
    return;
  }
  const ratio = spent / state.budget;
  bar.style.width = Math.min(100, ratio * 100) + '%';
  bar.style.background = ratio > 1 ? 'var(--danger)' : ratio > 0.8 ? 'var(--warn)' : 'var(--income)';
  const pct = (ratio * 100).toFixed(0);
  status.textContent = `${month} 사용 ${fmt(spent)}원 / ${fmt(state.budget)}원 (${pct}%)`;
}

function renderCharts(rows) {
  const ctxCat = document.getElementById('chartCategory').getContext('2d');
  const expenseRows = rows.filter(e => e.type === 'expense');
  const byCat = {};
  for (const e of expenseRows) byCat[e.category] = (byCat[e.category] || 0) + e.amount;
  const catLabels = Object.keys(byCat);
  const catData = Object.values(byCat);

  if (chartCategory) chartCategory.destroy();
  chartCategory = new Chart(ctxCat, {
    type: 'doughnut',
    data: {
      labels: catLabels,
      datasets: [{
        data: catData,
        backgroundColor: ['#6ea8ff', '#f87171', '#4ade80', '#fbbf24', '#a78bfa', '#fb923c', '#22d3ee', '#f472b6', '#94a3b8'],
        borderWidth: 0,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'right', labels: { color: '#e6e8ee', boxWidth: 12 } },
        title: { display: true, text: '카테고리별 지출', color: '#8a92a3' },
      },
    },
  });

  const byMonth = {};
  for (const e of rows) {
    const m = monthKey(e.date);
    if (!byMonth[m]) byMonth[m] = { income: 0, expense: 0 };
    byMonth[m][e.type] += e.amount;
  }
  const months = Object.keys(byMonth).sort();
  const incomeArr = months.map(m => byMonth[m].income);
  const expenseArr = months.map(m => byMonth[m].expense);

  const ctxTrend = document.getElementById('chartTrend').getContext('2d');
  if (chartTrend) chartTrend.destroy();
  chartTrend = new Chart(ctxTrend, {
    type: 'line',
    data: {
      labels: months,
      datasets: [
        { label: '수입', data: incomeArr, borderColor: '#4ade80', backgroundColor: 'rgba(74,222,128,0.1)', tension: 0.3, fill: true },
        { label: '지출', data: expenseArr, borderColor: '#f87171', backgroundColor: 'rgba(248,113,113,0.1)', tension: 0.3, fill: true },
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#e6e8ee' } },
        title: { display: true, text: '월별 추이', color: '#8a92a3' },
      },
      scales: {
        x: { ticks: { color: '#8a92a3' }, grid: { color: '#2a2f3a' } },
        y: { ticks: { color: '#8a92a3' }, grid: { color: '#2a2f3a' } },
      },
    },
  });
}

function renderInsights(rows) {
  const ul = document.getElementById('insightList');
  ul.innerHTML = '';
  const expenses = rows.filter(e => e.type === 'expense');
  if (expenses.length === 0) {
    ul.innerHTML = '<li>지출 기록이 쌓이면 인사이트가 표시돼요.</li>';
    return;
  }

  const byCat = {};
  for (const e of expenses) byCat[e.category] = (byCat[e.category] || 0) + e.amount;
  const sortedCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const total = expenses.reduce((a, e) => a + e.amount, 0);
  const topCat = sortedCats[0];
  addInsight(ul, `가장 큰 지출 카테고리는 <b>${escapeHtml(topCat[0])}</b>로 ${fmt(topCat[1])}원 (전체의 ${((topCat[1] / total) * 100).toFixed(1)}%)이에요.`);

  const byMonth = {};
  for (const e of expenses) {
    const m = monthKey(e.date);
    byMonth[m] = (byMonth[m] || 0) + e.amount;
  }
  const months = Object.keys(byMonth).sort();
  if (months.length >= 2) {
    const last = months[months.length - 1];
    const prev = months[months.length - 2];
    const diff = byMonth[last] - byMonth[prev];
    const pct = ((diff / byMonth[prev]) * 100).toFixed(1);
    const direction = diff > 0 ? '증가' : '감소';
    const cls = diff > 0 ? 'warn' : 'good';
    addInsight(ul, `${last} 지출이 ${prev} 대비 ${fmt(Math.abs(diff))}원 ${direction}했어요 (${pct}%).`, cls);
  }

  if (state.budget) {
    const thisMonth = currentMonth();
    const spent = byMonth[thisMonth] || 0;
    const ratio = spent / state.budget;
    if (ratio > 1) {
      addInsight(ul, `이번 달 예산을 ${fmt(spent - state.budget)}원 초과했어요. 다음 지출 전 한 번 더 생각해봐요.`, 'alert');
    } else if (ratio > 0.8) {
      addInsight(ul, `이번 달 예산의 ${(ratio * 100).toFixed(0)}%를 사용했어요. 페이스 조절이 필요해요.`, 'warn');
    } else if (ratio > 0) {
      addInsight(ul, `이번 달 예산의 ${(ratio * 100).toFixed(0)}%만 사용 중이에요. 잘 관리되고 있어요.`, 'good');
    }
  }

  const avg = total / expenses.length;
  const outliers = expenses.filter(e => e.amount >= avg * 2.5).sort((a, b) => b.amount - a.amount).slice(0, 3);
  for (const o of outliers) {
    addInsight(ul, `<b>${o.date}</b> ${escapeHtml(o.category)} 지출 ${fmt(o.amount)}원은 평균(${fmt(Math.round(avg))}원)보다 크게 높아요.`, 'warn');
  }

  const dayCount = {};
  for (const e of expenses) {
    const d = new Date(e.date).getDay();
    dayCount[d] = (dayCount[d] || 0) + e.amount;
  }
  const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
  const topDay = Object.entries(dayCount).sort((a, b) => b[1] - a[1])[0];
  if (topDay) {
    addInsight(ul, `요일별로 보면 <b>${dayNames[topDay[0]]}요일</b>에 가장 많이 써요. (총 ${fmt(topDay[1])}원)`);
  }
}

function addInsight(ul, html, cls = '') {
  const li = document.createElement('li');
  if (cls) li.className = cls;
  li.innerHTML = html;
  ul.appendChild(li);
}

function render() {
  const rows = getFiltered();
  renderSummary(rows);
  renderTable(rows);
  renderCategoryOptions();
  renderBudget();
  renderCharts(state.entries);
  renderInsights(state.entries);
}

function addEntry(e) {
  state.entries.push(e);
  persist();
  render();
}

function deleteEntry(id) {
  state.entries = state.entries.filter(e => e.id !== id);
  persist();
  render();
}

function bindEvents() {
  document.getElementById('fDate').value = todayStr();

  document.getElementById('entryForm').addEventListener('submit', ev => {
    ev.preventDefault();
    const entry = {
      id: uid(),
      date: document.getElementById('fDate').value,
      type: document.getElementById('fType').value,
      category: document.getElementById('fCategory').value.trim(),
      amount: Number(document.getElementById('fAmount').value),
      memo: document.getElementById('fMemo').value.trim(),
    };
    if (!entry.date || !entry.category || !entry.amount) return;
    addEntry(entry);
    ev.target.reset();
    document.getElementById('fDate').value = todayStr();
  });

  document.querySelector('#entryTable tbody').addEventListener('click', ev => {
    const btn = ev.target.closest('.btn-del');
    if (!btn) return;
    if (confirm('이 기록을 삭제할까요?')) deleteEntry(btn.dataset.id);
  });

  const filterEls = ['filterFrom', 'filterTo', 'filterType', 'filterCategory', 'filterKeyword'];
  for (const id of filterEls) {
    document.getElementById(id).addEventListener('input', () => {
      state.filter = {
        from: document.getElementById('filterFrom').value,
        to: document.getElementById('filterTo').value,
        type: document.getElementById('filterType').value,
        category: document.getElementById('filterCategory').value,
        keyword: document.getElementById('filterKeyword').value,
      };
      const rows = getFiltered();
      renderSummary(rows);
      renderTable(rows);
    });
  }

  document.getElementById('sortKey').addEventListener('change', e => {
    state.sort = e.target.value;
    renderTable(getFiltered());
  });

  document.getElementById('btnClearFilter').addEventListener('click', () => {
    for (const id of filterEls) document.getElementById(id).value = '';
    state.filter = { from: '', to: '', type: '', category: '', keyword: '' };
    render();
  });

  document.getElementById('btnSaveBudget').addEventListener('click', () => {
    const v = Number(document.getElementById('budgetInput').value) || 0;
    state.budget = v;
    localStorage.setItem(BUDGET_KEY, String(v));
    renderBudget();
    renderInsights(state.entries);
  });

  document.getElementById('btnExport').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ entries: state.entries, budget: state.budget }, null, 2)],
      { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `money-diary-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('fileImport').addEventListener('change', async ev => {
    const file = ev.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!Array.isArray(data.entries)) throw new Error('형식이 올바르지 않아요.');
      if (confirm(`${data.entries.length}건을 불러와 기존 데이터에 합칠까요? (취소: 덮어쓰기)`)) {
        const ids = new Set(state.entries.map(e => e.id));
        for (const e of data.entries) if (!ids.has(e.id)) state.entries.push(e);
      } else {
        state.entries = data.entries;
      }
      if (typeof data.budget === 'number') {
        state.budget = data.budget;
        localStorage.setItem(BUDGET_KEY, String(data.budget));
      }
      persist();
      render();
    } catch (e) {
      alert('가져오기 실패: ' + e.message);
    }
    ev.target.value = '';
  });

  document.getElementById('btnReset').addEventListener('click', () => {
    if (!confirm('모든 기록을 삭제할까요? 이 작업은 되돌릴 수 없어요.')) return;
    state.entries = [];
    persist();
    render();
  });
}

bindEvents();
render();
