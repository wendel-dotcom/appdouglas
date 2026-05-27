const state = {
  token: sessionStorage.getItem('cg_token') || '',
  categories: [],
  expenses: [],
  dashboard: null,
  editingId: null
};

const $ = (id) => document.getElementById(id);
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function setMessage(id, text, ok = false) {
  const el = $(id);
  el.textContent = text || '';
  el.style.color = ok ? '#16a34a' : '#ef4444';
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(`/api/${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) logout(false);
    throw new Error(data.error || 'Erro ao acessar o servidor.');
  }
  return data;
}

function showApp(isLogged) {
  $('loginView').classList.toggle('hidden', isLogged);
  $('appView').classList.toggle('hidden', !isLogged);
}

async function login(event) {
  event.preventDefault();
  setMessage('loginMessage', '');
  try {
    const data = await api('login', {
      method: 'POST',
      body: JSON.stringify({ username: $('username').value, password: $('password').value })
    });
    state.token = data.token;
    sessionStorage.setItem('cg_token', state.token);
    showApp(true);
    await loadAll();
  } catch (err) {
    setMessage('loginMessage', err.message);
  }
}

function logout(clear = true) {
  state.token = '';
  sessionStorage.removeItem('cg_token');
  showApp(false);
  if (clear) $('password').value = '';
}

async function verifySession() {
  if (!state.token) return showApp(false);
  try {
    await api('me');
    showApp(true);
    await loadAll();
  } catch {
    logout(false);
  }
}

async function loadAll() {
  const month = $('monthFilter').value || currentMonth();
  const [categories, dashboard, expenses] = await Promise.all([
    api('categories'),
    api(`dashboard?month=${encodeURIComponent(month)}`),
    api(`expenses?month=${encodeURIComponent(month)}`)
  ]);
  state.categories = categories.categories || [];
  state.dashboard = dashboard;
  state.expenses = expenses.expenses || [];
  render();
}

function render() {
  renderCategories();
  renderDashboard();
  renderExpenses();
}

function renderCategories() {
  const select = $('categoryId');
  select.innerHTML = state.categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  $('categoryList').innerHTML = state.categories.map(c => `
    <span class="chip"><i class="dot" style="background:${c.color}"></i>${escapeHtml(c.name)}</span>
  `).join('');
}

function renderDashboard() {
  const s = state.dashboard?.summary || { total: 0, count: 0, max_expense: 0, avg_expense: 0 };
  $('totalMonth').textContent = money.format(s.total || 0);
  $('countMonth').textContent = s.count || 0;
  $('maxExpense').textContent = money.format(s.max_expense || 0);
  $('avgExpense').textContent = money.format(s.avg_expense || 0);
  drawBarChart('categoryChart', state.dashboard?.byCategory || [], 'name');
  drawLineChart('dailyChart', state.dashboard?.byDay || []);

  const top = state.dashboard?.topExpenses || [];
  $('topExpenses').innerHTML = top.length ? top.map(e => `
    <div class="list-row"><div><b>${escapeHtml(e.establishment)}</b><small>${formatDate(e.spent_at)} · ${escapeHtml(e.category_name)}</small></div><strong>${money.format(e.amount || 0)}</strong></div>
  `).join('') : '<div class="empty">Nenhum gasto neste mes.</div>';

  const pay = state.dashboard?.byPayment || [];
  $('paymentList').innerHTML = pay.length ? pay.map(p => `
    <div class="list-row"><div><b>${escapeHtml(p.payment_method || 'Outros')}</b><small>${p.count} compra(s)</small></div><strong>${money.format(p.total || 0)}</strong></div>
  `).join('') : '<div class="empty">Nenhum pagamento registrado.</div>';
}

function renderExpenses() {
  const filter = ($('textFilter').value || '').trim().toLowerCase();
  const rows = state.expenses.filter(e => !filter || e.establishment.toLowerCase().includes(filter));
  $('expenseTable').innerHTML = rows.length ? rows.map(e => `
    <tr>
      <td>${formatDate(e.spent_at)}</td>
      <td>${escapeHtml(e.establishment)}</td>
      <td>${escapeHtml(e.category_name || '')}</td>
      <td>${escapeHtml(e.payment_method || '')}</td>
      <td>${money.format(e.amount || 0)}</td>
      <td><div class="row-actions"><button class="ghost" onclick="editExpense('${e.id}')">Editar</button><button class="danger" onclick="deleteExpense('${e.id}')">Excluir</button></div></td>
    </tr>
  `).join('') : '<tr><td colspan="6" class="empty">Nenhum gasto encontrado para este mes.</td></tr>';
}

async function saveExpense(event) {
  event.preventDefault();
  setMessage('formMessage', '');
  const payload = {
    id: $('expenseId').value || undefined,
    establishment: $('establishment').value,
    amount: $('amount').value,
    spentAt: $('spentAt').value,
    categoryId: $('categoryId').value,
    paymentMethod: $('paymentMethod').value,
    notes: $('notes').value
  };
  try {
    await api('expenses', { method: payload.id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    setMessage('formMessage', payload.id ? 'Gasto atualizado.' : 'Gasto salvo.', true);
    clearForm();
    await loadAll();
  } catch (err) {
    setMessage('formMessage', err.message);
  }
}

window.editExpense = function(id) {
  const e = state.expenses.find(x => x.id === id);
  if (!e) return;
  $('expenseId').value = e.id;
  $('establishment').value = e.establishment;
  $('amount').value = e.amount;
  $('spentAt').value = String(e.spent_at).slice(0, 10);
  $('categoryId').value = e.category_id;
  $('paymentMethod').value = e.payment_method || 'Outros';
  $('notes').value = e.notes || '';
  $('cancelEditBtn').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.deleteExpense = async function(id) {
  if (!confirm('Excluir este gasto?')) return;
  await api(`expenses?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  await loadAll();
};

function clearForm() {
  $('expenseId').value = '';
  $('establishment').value = '';
  $('amount').value = '';
  $('spentAt').value = today();
  $('notes').value = '';
  $('cancelEditBtn').classList.add('hidden');
}

async function addCategory(event) {
  event.preventDefault();
  const name = $('categoryName').value.trim();
  if (!name) return;
  await api('categories', { method: 'POST', body: JSON.stringify({ name, color: $('categoryColor').value }) });
  $('categoryName').value = '';
  await loadAll();
}

function drawBarChart(canvasId, data, labelKey) {
  const canvas = $(canvasId);
  const ctx = canvas.getContext('2d');
  const { w, h } = setupCanvas(canvas, ctx);
  ctx.clearRect(0, 0, w, h);
  if (!data.length) return drawEmpty(ctx, w, h);
  const max = Math.max(...data.map(d => d.total), 1);
  const gap = 14;
  const barH = Math.max(24, (h - 30 - gap * (data.length - 1)) / data.length);
  ctx.font = '24px sans-serif';
  data.slice(0, 7).forEach((d, i) => {
    const y = 18 + i * (barH + gap);
    const width = Math.max(6, (w - 150) * (d.total / max));
    ctx.fillStyle = d.color || '#2563eb';
    roundRect(ctx, 0, y, width, barH, 12);
    ctx.fillStyle = '#0f172a';
    ctx.font = '22px sans-serif';
    ctx.fillText(d[labelKey], 8, y + barH / 2 + 7);
    ctx.textAlign = 'right';
    ctx.fillText(money.format(d.total), w - 4, y + barH / 2 + 7);
    ctx.textAlign = 'left';
  });
}

function drawLineChart(canvasId, data) {
  const canvas = $(canvasId);
  const ctx = canvas.getContext('2d');
  const { w, h } = setupCanvas(canvas, ctx);
  ctx.clearRect(0, 0, w, h);
  if (!data.length) return drawEmpty(ctx, w, h);
  const pad = 28;
  const max = Math.max(...data.map(d => d.total), 1);
  const points = data.map((d, i) => ({
    x: pad + (i * (w - pad * 2)) / Math.max(data.length - 1, 1),
    y: h - pad - ((d.total / max) * (h - pad * 2)),
    raw: d
  }));
  ctx.strokeStyle = '#dbeafe';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(pad, h - pad); ctx.lineTo(w - pad, h - pad); ctx.stroke();
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 5;
  ctx.beginPath();
  points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.stroke();
  ctx.fillStyle = '#2563eb';
  points.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill(); });
  const last = points.at(-1);
  ctx.fillStyle = '#0f172a';
  ctx.font = '22px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(money.format(last.raw.total), w - pad, Math.max(28, last.y - 12));
  ctx.textAlign = 'left';
}

function setupCanvas(canvas, ctx) {
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(320, rect.width);
  const h = Number(canvas.getAttribute('height'));
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { w, h };
}

function drawEmpty(ctx, w, h) {
  ctx.fillStyle = '#64748b';
  ctx.font = '18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Sem dados para o periodo.', w / 2, h / 2);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function formatDate(value) {
  return dateFmt.format(new Date(String(value).slice(0, 10) + 'T00:00:00Z'));
}

function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

function bind() {
  $('monthFilter').value = currentMonth();
  $('spentAt').value = today();
  $('loginForm').addEventListener('submit', login);
  $('logoutBtn').addEventListener('click', () => logout());
  $('refreshBtn').addEventListener('click', loadAll);
  $('monthFilter').addEventListener('change', loadAll);
  $('expenseForm').addEventListener('submit', saveExpense);
  $('categoryForm').addEventListener('submit', addCategory);
  $('cancelEditBtn').addEventListener('click', clearForm);
  $('textFilter').addEventListener('input', renderExpenses);
  window.addEventListener('resize', () => state.dashboard && renderDashboard());
}

bind();
verifySession();
