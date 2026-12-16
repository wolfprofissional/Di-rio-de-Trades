{
/* ── utilidades ── */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt0 = n => (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('pt-BR');
const sfmt = n => (n > 0 ? '+' : '') + fmt(n);
const brl = n => (n < 0 ? '-' : '') + 'R$ ' + Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = v => { const n = parseFloat(String(v ?? '').replace(/[\s ]/g, '').replace(/,(?=\d+$)/, '.')); return isFinite(n) ? n : 0; };
const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
const TZ = 'America/Sao_Paulo', DAY = 86400000;
const keyOf = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: TZ });
const today = () => keyOf(Date.now());
const kDate = k => new Date(k + 'T12:00:00Z');
const kAdd = (k, d) => new Date(kDate(k).getTime() + d * DAY).toISOString().slice(0, 10);
const days = (a, b) => Math.round((kDate(b) - kDate(a)) / DAY);
const dShort = k => k ? kDate(k).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' }) : '–';
const dLong = k => k ? kDate(k).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–';
const mName = m => cap(kDate(m + '-15').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).replace('.', ''));
const mLong = m => cap(kDate(m + '-15').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const k$ = n => n >= 1000 ? '$' + (n / 1000).toLocaleString('pt-BR') + 'k' : '$' + n;
const kpiHTML = items => items.map(([a, b, c, d]) => `<div class="kpi"><small>${esc(a)}</small><b class="${c || ''}">${esc(b)}</b>${d ? `<i>${esc(d)}</i>` : ''}</div>`).join('');
const toast = t => { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 3200); };
const note = (t, ok) => { const n = $('#note'); n.textContent = t || ''; n.hidden = !t; n.className = 'note' + (ok ? ' ok' : ''); };

/* Modelos prontos: preços de tabela (dez/2026), sem cupom */
const PRESETS = [
  ['FundingPips', '2 Step Pro', 2, [[5000, 29], [10000, 55], [25000, 109], [50000, 219], [100000, 399], [200000, 798]]],
  ['FundedNext', 'Stellar 2-Step', 2, [[6000, 59.99], [15000, 119.99], [25000, 199.99], [50000, 299.99], [100000, 549.99], [200000, 1099.99]]],
  ['FundedNext', 'Stellar 1-Step', 1, [[6000, 65.99], [15000, 129.99], [25000, 219.99], [50000, 329.99], [100000, 569.99], [200000, 1099.99]]],
  ['FundedNext', 'Stellar Lite', 2, [[5000, 32.99], [10000, 59.99], [25000, 139.99], [50000, 229.99], [100000, 399.99], [200000, 798.99]]]
];
const presetOptions = () => '<option value="">Escolher (opcional)…</option>' + PRESETS.map(([m, mo, f, sz], i) => sz.map(([z, p], j) => `<option value="${i}|${j}">${m} ${mo} · ${k$(z)} · ${fmt(p)}</option>`).join('')).join('');

/* ── estado ── */
let cfg = {}, view = 'painel', accF = 'all', calM = today().slice(0, 7), calDay = today(), editId = null;
const contas = () => cfg.contas || [], saques = () => cfg.saques || [], planos = () => cfg.planos || [];
async function save(msg) { try { await DB.saveSettings({ ...cfg }); if (msg) toast(msg); return true; } catch (e) { toast('Não consegui salvar. Confira a internet e tente de novo.'); return false; } }

/* ── regras de cada conta ── */
const ST = { f1: 'Fase 1', f2: 'Fase 2', master: 'Financiada', repf1: 'Reprovada na fase 1', repf2: 'Reprovada na fase 2', perdida: 'Financiada perdida' };
const fases = c => +c.fases === 1 ? 1 : 2;
const isMaster = c => c.status === 'master' || c.status === 'perdida';
const passed1 = c => fases(c) === 1 ? isMaster(c) : (!!c.f1 || ['f2', 'master', 'perdida', 'repf2'].includes(c.status));
const passed2 = c => fases(c) === 2 && (!!c.f2 || isMaster(c));
const ativa = c => ['f1', 'f2', 'master'].includes(c.status);
const accName = c => `${c.mesa || 'Conta'} ${c.modelo || ''} ${c.tam ? k$(c.tam) : ''}`.replace(/\s+/g, ' ').trim();
const accSaques = c => saques().filter(s => s.contaId === c.id);
const fx = () => num((cfg.wd || {}).fx) || 5.4;
function stageInfo(c) {
  const t = today();
  if (c.status === 'f1') return { label: 'Fase 1', since: c.compra, cls: '' };
  if (c.status === 'f2') return { label: 'Fase 2', since: c.f1 || c.compra, cls: '' };
  if (c.status === 'master') return { label: 'Financiada', since: c.mdate || c.f2 || c.f1, cls: 'pc' };
  return { label: ST[c.status] || '–', since: c.fim, cls: 'pv', end: true, t };
}

/* ── métricas gerais ── */
function metrics() {
  const C = contas(), S = saques();
  const gasto = C.reduce((a, c) => a + num(c.preco), 0), reemb = C.reduce((a, c) => a + num(c.reemb), 0);
  const sacUsd = S.reduce((a, s) => a + num(s.usdt), 0), sacBrl = S.reduce((a, s) => a + num(s.net), 0), pedido = S.reduce((a, s) => a + num(s.gross), 0), imposto = S.reduce((a, s) => a + num(s.tax), 0);
  const p1 = C.filter(passed1).length, d1 = C.filter(c => passed1(c) || c.status === 'repf1').length;
  const two = C.filter(c => fases(c) === 2 && passed1(c));
  const p2 = two.filter(passed2).length, d2 = two.filter(c => passed2(c) || c.status === 'repf2').length;
  const masters = C.filter(isMaster), decided = C.filter(c => isMaster(c) || c.status === 'repf1' || c.status === 'repf2').length;
  const comSaque = masters.filter(c => accSaques(c).length).length;
  const perdidas = C.filter(c => c.status === 'perdida').length;
  const tempos = masters.filter(c => c.compra && (c.mdate || c.f2 || c.f1)).map(c => days(c.compra, c.mdate || c.f2 || c.f1));
  const lucro = sacUsd + reemb - gasto, lucroBrl = sacBrl + (reemb - gasto) * fx();
  const t = today(), prox = planos().filter(p => p.data >= t), in30 = prox.filter(p => p.data <= kAdd(t, 30)).reduce((a, p) => a + num(p.preco), 0);
  return { C, S, gasto, reemb, sacUsd, sacBrl, pedido, imposto, p1, d1, p2, d2, masters, decided, comSaque, perdidas, tempos, lucro, lucroBrl, prox, in30,
    ativasF: C.filter(c => c.status === 'f1' || c.status === 'f2').length, ativasM: C.filter(c => c.status === 'master').length };
}

/* ── render ── */
const TITLES = { painel: 'Painel', contas: 'Contas', saques: 'Saques', planejamento: 'Planejamento', calendario: 'Calendário', ajustes: 'Ajustes' };
function render() {
  $$('.view').forEach(s => s.hidden = s.id !== 'v-' + view);
  $$('#tabs a,#bottom a').forEach(a => a.classList.toggle('on', a.dataset.v === view));
  $('#vtitle').textContent = TITLES[view];
  const m = metrics();
  $('#vsub').textContent = `${m.C.length} ${m.C.length === 1 ? 'conta comprada' : 'contas compradas'} · ${m.ativasF} em avaliação · ${m.ativasM} ${m.ativasM === 1 ? 'financiada ativa' : 'financiadas ativas'}`;
  ({ painel: () => rPainel(m), contas: rContas, saques: rSaques, planejamento: rPlano, calendario: rCal, ajustes: () => {} })[view]();
}

function rPainel(m) {
  $('#hNet').textContent = sfmt(m.lucro); $('#hNet').className = m.lucro >= 0 ? 'pos' : 'neg';
  $('#hNetBrl').textContent = `${m.lucroBrl >= 0 ? '+' : ''}${brl(m.lucroBrl)} no bolso, já com taxas e imposto`;
  $('#hSub').textContent = `Recebeu ${fmt(m.sacUsd)} em saques${m.reemb ? ' e ' + fmt(m.reemb) + ' de reembolsos' : ''} e gastou ${fmt(m.gasto)} em contas. ${m.gasto ? 'Retorno de ' + Math.round(m.lucro / m.gasto * 100) + '% sobre o gasto.' : ''}`;
  const steps = [['Compradas', m.C.length], ['Passaram a fase 1', m.p1], ['Financiadas', m.masters.length], ['Com saque', m.comSaque]];
  const mx = Math.max(1, m.C.length);
  $('#funnel').innerHTML = steps.map(([a, b]) => `<div class="frow"><span>${a}</span><div class="ftr"><i style="width:${b / mx * 100}%"></i></div><b>${b}</b></div>`).join('');
  const med = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null, tm = med(m.tempos);
  $('#kpis').innerHTML = kpiHTML([
    ['Aprovação na fase 1', pct(m.p1, m.d1), '', `${m.p1} de ${m.d1} ${m.d1 === 1 ? 'concluída' : 'concluídas'}`],
    ['Aprovação na fase 2', pct(m.p2, m.d2), '', `${m.p2} de ${m.d2} ${m.d2 === 1 ? 'concluída' : 'concluídas'}`],
    ['Viraram financiadas', pct(m.masters.length, m.decided), '', `${m.masters.length} de ${m.decided} testes encerrados`],
    ['Saque por aprovação', pct(m.comSaque, m.masters.length), '', `${m.comSaque} de ${m.masters.length} financiadas já sacaram`],
    ['Total sacado', fmt(m.sacUsd), 'pos', `${m.S.length} ${m.S.length === 1 ? 'saque' : 'saques'} · ${brl(m.sacBrl)}`],
    ['Saque médio', m.S.length ? fmt(m.sacUsd / m.S.length) : '–', '', 'por saque recebido'],
    ['Gasto com contas', fmt(m.gasto), 'neg', `${m.C.length} ${m.C.length === 1 ? 'compra' : 'compras'}`],
    ['Custo por financiada', m.masters.length ? fmt(m.gasto / m.masters.length) : '–', '', 'gasto ÷ contas financiadas'],
    ['Tempo até financiar', tm == null ? '–' : tm + ' dias', '', 'da compra até a conta Master'],
    ['Financiadas perdidas', String(m.perdidas), m.perdidas ? 'neg' : '', `de ${m.masters.length} financiadas`],
    ['Imposto pago/estimado', brl(m.imposto), '', 'carnê-leão dos saques'],
    ['Compras nos próximos 30 dias', fmt(m.in30), '', `${m.prox.length} ${m.prox.length === 1 ? 'compra planejada' : 'compras planejadas'} no total`]
  ]);
  const open = m.C.filter(ativa).sort((a, b) => ({ master: 0, f2: 1, f1: 2 }[a.status] - { master: 0, f2: 1, f1: 2 }[b.status]));
  $('#accCards').innerHTML = open.length ? open.map(cardHTML).join('') : '<p class="empty">Nenhuma conta ativa. Cadastre uma em <b>+ Nova conta</b>.</p>';
  drawMonths(m);
  const nx = m.prox.slice().sort((a, b) => a.data.localeCompare(b.data)).slice(0, 6);
  $('#nextBuys').innerHTML = nx.length ? nx.map(p => `<div class="op" data-plan="${esc(p.id)}"><span class="d">${esc(dShort(p.data))}</span><span class="m">${esc(p.mesa)} ${esc(p.modelo)} <span>${p.tam ? k$(p.tam) : ''}</span></span><span class="r"><b class="neg">−${fmt(num(p.preco))}</b><small>em ${days(today(), p.data)} dias</small></span></div>`).join('') + `<p class="help" style="margin-top:10px">Nos próximos 30 dias: <b>${fmt(m.in30)}</b> (${brl(m.in30 * fx())}).</p>` : '<p class="empty">Nenhuma compra planejada.</p>';
}

function cardHTML(c) {
  const f = fases(c), st = stageInfo(c), sq = accSaques(c), tot = sq.reduce((a, s) => a + num(s.usdt), 0);
  const labels = f === 2 ? ['Compra', 'Fase 1', 'Fase 2', 'Financiada', 'Saques'] : ['Compra', 'Fase 1', 'Financiada', 'Saques'];
  const idx = c.status === 'f1' ? 1 : c.status === 'f2' ? 2 : c.status === 'master' ? (sq.length ? f + 2 : f + 1) : 0;
  const dates = f === 2 ? [c.compra, c.f1, c.f2 || c.mdate, c.mdate, sq.length ? sq[sq.length - 1].date : ''] : [c.compra, c.mdate || c.f1, c.mdate, sq.length ? sq[sq.length - 1].date : ''];
  const lastS = sq.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  const res = tot + num(c.reemb) - num(c.preco);
  const next = c.status === 'master' ? (lastS ? `Último saque em ${dShort(lastS.date)} · próximo ciclo a partir de ${dShort(kAdd(lastS.date, 7))}` : `Primeiro saque liberado 7 dias depois do 1º trade na Master.`) : c.status === 'f2' ? 'Bater a meta da fase 2 para virar financiada.' : 'Bater a meta da fase 1.';
  return `<article class="acc" data-acc="${esc(c.id)}" tabindex="0">
    <div class="acc-h"><div><b>${esc(accName(c))}</b><div class="mute" style="font-size:13px">${c.nm || c.n2 || c.n1 ? '#' + esc(c.nm || c.n2 || c.n1) + ' · ' : ''}comprada em ${esc(dShort(c.compra))} por ${fmt(num(c.preco))}</div></div><span class="pill ${st.cls}">${esc(st.label)}</span></div>
    <ol class="track2">${labels.map((l, i) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}"><span></span><b>${l}</b><small>${i < idx && dates[i] ? esc(dShort(dates[i])) : i === idx && st.since ? 'há ' + days(st.since, today()) + ' dias' : ''}</small></li>`).join('')}</ol>
    <div class="acc-f"><span>${esc(next)}</span><span class="r"><small>saques ${fmt(tot)}</small><b class="${res >= 0 ? 'pos' : 'neg'}">${sfmt(res)}</b></span></div>
  </article>`;
}

function rContas() {
  $$('#accFilter button').forEach(b => b.classList.toggle('on', b.dataset.f === accF));
  const L = contas().filter(c => accF === 'all' || (accF === 'ativas' && (c.status === 'f1' || c.status === 'f2')) || (accF === 'master' && c.status === 'master') || (accF === 'fim' && !ativa(c))).sort((a, b) => (b.compra || '').localeCompare(a.compra || ''));
  $('#accEmpty').hidden = L.length > 0; $('#accTbl').hidden = !L.length;
  $('#accTbl tbody').innerHTML = L.map(c => { const st = stageInfo(c), tot = accSaques(c).reduce((a, s) => a + num(s.usdt), 0), res = tot + num(c.reemb) - num(c.preco);
    return `<tr data-acc="${esc(c.id)}"><td><b>${esc(accName(c))}</b><br><small class="mute">${c.nm || c.n2 || c.n1 ? '#' + esc(c.nm || c.n2 || c.n1) : 'sem número'}</small></td><td><span class="pill ${st.cls}">${esc(st.label)}</span><br><small class="mute">${st.since ? (st.end ? 'em ' : 'desde ') + esc(dShort(st.since)) : ''}</small></td><td class="n">${fmt(num(c.preco))}</td><td class="hide-sm">${esc(dLong(c.compra))}</td><td class="n">${fmt(tot)}<br><small class="mute">${accSaques(c).length} ${accSaques(c).length === 1 ? 'saque' : 'saques'}</small></td><td class="n ${res >= 0 ? 'pos' : 'neg'}">${sfmt(res)}</td></tr>`; }).join('');
}

/* ── gráfico mensal ── */
function drawMonths(m) {
  const svg = $('#cMonth'), W = svg.clientWidth || 500, H = svg.clientHeight || 230;
  const t = today().slice(0, 7), ev = [...m.C.map(c => c.compra), ...m.S.map(s => s.date), ...planos().map(p => p.data)].filter(Boolean).map(k => k.slice(0, 7));
  let first = ev.length ? ev.reduce((a, b) => a < b ? a : b) : t, last = ev.length ? ev.reduce((a, b) => a > b ? a : b) : t;
  if (last < t) last = t;
  const months = []; for (let k = first; k <= last && months.length < 24; k = kAdd(k + '-28', 5).slice(0, 7)) months.push(k);
  const rows = months.map(k => ({ k, g: m.C.filter(c => (c.compra || '').startsWith(k)).reduce((a, c) => a + num(c.preco) - num(c.reemb), 0), s: m.S.filter(s => s.date.startsWith(k)).reduce((a, s) => a + num(s.usdt), 0), p: planos().filter(p => p.data.startsWith(k) && p.data >= today()).reduce((a, p) => a + num(p.preco), 0) }));
  let cum = 0; rows.forEach(r => { cum += r.s - r.g; r.c = cum; });
  const vals = rows.flatMap(r => [r.s, -(r.g + r.p), r.c]), mx = Math.max(10, ...vals), mn = Math.min(-10, ...vals);
  const pl = 52, pr = 8, pt = 8, pb = 24, bw = (W - pl - pr) / rows.length, y = v => pt + (mx - v) / (mx - mn) * (H - pt - pb);
  const st = (() => { const r = (mx - mn) / 4, e = 10 ** Math.floor(Math.log10(r)), f = r / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; })();
  let s = ''; for (let v = Math.ceil(mn / st) * st; v <= mx; v += st) s += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--mute)">${fmt0(v)}</text>`;
  const w = Math.min(26, bw * .32);
  rows.forEach((r, i) => { const x = pl + i * bw + bw / 2;
    if (r.s) s += `<rect x="${x - w - 1}" y="${y(r.s)}" width="${w}" height="${y(0) - y(r.s)}" rx="3" fill="var(--win)"/>`;
    if (r.g) s += `<rect x="${x + 1}" y="${y(0)}" width="${w}" height="${y(-r.g) - y(0)}" rx="3" fill="var(--loss)"/>`;
    if (r.p) s += `<rect x="${x + 1}" y="${y(-r.g)}" width="${w}" height="${y(-r.g - r.p) - y(-r.g)}" rx="3" fill="var(--loss)" opacity=".35"/>`;
    if (rows.length <= 12 || i % 2 === 0) s += `<text x="${x}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--mute)">${esc(mName(r.k))}</text>`; });
  s += `<polyline fill="none" stroke="var(--acc)" stroke-width="2.5" points="${rows.map((r, i) => `${pl + i * bw + bw / 2},${y(r.c)}`).join(' ')}"/>` + rows.map((r, i) => `<circle cx="${pl + i * bw + bw / 2}" cy="${y(r.c)}" r="3.5" fill="var(--acc)"/>`).join('');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
}
const monthRO = new ResizeObserver(() => { if (view === 'painel') drawMonths(metrics()); }); monthRO.observe($('#cMonth'));

/* ── conta: criar e editar ── */
const A = ['mesa', 'modelo', 'fases', 'tam', 'preco', 'compra', 'status', 'n1', 'f1', 'n2', 'f2', 'nm', 'mdate', 'fim', 'reemb', 'notas'];
const AID = { mesa: 'aMesa', modelo: 'aModelo', fases: 'aFases', tam: 'aTam', preco: 'aPreco', compra: 'aCompra', status: 'aStatus', n1: 'aN1', f1: 'aF1', n2: 'aN2', f2: 'aF2', nm: 'aNM', mdate: 'aMD', fim: 'aFim', reemb: 'aReemb', notas: 'aNotas' };
function syncFases() { const two = $('#aFases').value === '2'; $$('.f2only').forEach(e => e.hidden = !two); $('#aStatus option[value=f2]').hidden = !two; $('#aStatus option[value=repf2]').hidden = !two; }
function openAcc(id, pre) {
  editId = id; const c = id ? contas().find(x => x.id === id) : { fases: 2, status: 'f1', compra: today(), ...(pre || {}) };
  $('#aPreset').innerHTML = presetOptions();
  A.forEach(k => $('#' + AID[k]).value = c[k] ?? '');
  $('#dTitle').textContent = id ? accName(c) : 'Nova conta';
  const sq = id ? accSaques(c) : [];
  $('#dSub').textContent = id ? `Comprada em ${dLong(c.compra)} · ${ST[c.status]}` : 'Cadastre a compra; atualize a situação quando passar de fase.';
  $('#dFacts').hidden = !id;
  if (id) { const tot = sq.reduce((a, s) => a + num(s.usdt), 0); $('#dFacts').innerHTML = `<div><small>Pago</small><b>${fmt(num(c.preco))}</b></div><div><small>Saques</small><b>${fmt(tot)} (${sq.length})</b></div><div><small>Resultado</small><b class="${tot + num(c.reemb) - num(c.preco) >= 0 ? 'pos' : 'neg'}">${sfmt(tot + num(c.reemb) - num(c.preco))}</b></div>`; }
  $('#dDel').hidden = !id; syncFases(); $('#dlg').showModal();
}
$('#aPreset').onchange = e => { const v = e.target.value; if (!v) return; const [i, j] = v.split('|').map(Number), [m, mo, f, sz] = PRESETS[i]; $('#aMesa').value = m; $('#aModelo').value = mo; $('#aFases').value = f; $('#aTam').value = sz[j][0]; if (!editId || !num($('#aPreco').value)) $('#aPreco').value = sz[j][1]; syncFases(); };
$('#aFases').onchange = syncFases;
$('#aStatus').onchange = () => { const s = $('#aStatus').value, t = today();
  if (s === 'f2' && !$('#aF1').value) $('#aF1').value = t;
  if (s === 'master') { if ($('#aFases').value === '2' && !$('#aF2').value) $('#aF2').value = t; if ($('#aFases').value === '1' && !$('#aF1').value) $('#aF1').value = t; if (!$('#aMD').value) $('#aMD').value = t; }
  if (['repf1', 'repf2', 'perdida'].includes(s) && !$('#aFim').value) $('#aFim').value = t; };
$('#dClose').onclick = () => $('#dlg').close();
$('#dform').onsubmit = async e => {
  e.preventDefault();
  const o = {}; A.forEach(k => o[k] = $('#' + AID[k]).value.trim());
  ['tam', 'preco', 'reemb', 'fases'].forEach(k => o[k] = num(o[k]));
  if (!o.mesa) { toast('Informe a mesa.'); return; }
  const old = cfg.contas || [];
  cfg.contas = editId ? old.map(c => c.id === editId ? { ...c, ...o } : c) : [...old, { id: uid(), ...o }];
  if (await save(editId ? 'Conta atualizada.' : 'Conta cadastrada.')) { $('#dlg').close(); render(); } else cfg.contas = old;
};
$('#dDel').onclick = async () => {
  const c = contas().find(x => x.id === editId); if (!c) return;
  const n = accSaques(c).length;
  if (!window.confirm || !confirm(`Excluir ${accName(c)}?${n ? ` Os ${n} saques dela continuam registrados, sem conta.` : ''}`)) return;
  const old = cfg.contas; cfg.contas = old.filter(x => x.id !== editId);
  if (await save('Conta excluída.')) { $('#dlg').close(); render(); } else cfg.contas = old;
};
$('#newAcc').onclick = () => openAcc(null);
document.addEventListener('click', e => { const a = e.target.closest('[data-acc]'); if (a) openAcc(a.dataset.acc); });
document.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = e.target.closest && e.target.closest('[data-acc]'); if (a) openAcc(a.dataset.acc); } });
$('#accFilter').onclick = e => { const b = e.target.closest('button'); if (b) { accF = b.dataset.f; rContas(); } };

/* ── saques ── */
const WD = { pct: 80, fee: 3, fx: 5.4, spread: 0.6, taxMode: 'auto' };
const wcfg = () => { const w = { ...WD, ...(cfg.wd || {}) }; if (w.spread === 1.5) w.spread = 0.6; if (!w.taxMode) w.taxMode = 'auto'; return w; };
/* IRPF mensal 2026 (Lei 15.270/2025): desconto simplificado, tabela progressiva e redutor até R$ 7.350 */
function irMes(b) {
  if (b <= 0) return 0;
  const r = b; b = Math.max(0, b - 607.20);
  const t = b <= 2428.80 ? 0 : b <= 2826.65 ? b * .075 - 182.16 : b <= 3751.05 ? b * .15 - 394.16 : b <= 4664.68 ? b * .225 - 675.49 : b * .275 - 908.73;
  const red = r <= 5000 ? 312.89 : r <= 7350 ? 978.62 - .133145 * r : 0;
  return Math.max(0, t - Math.max(0, red));
}
function wCalc() {
  const g = num($('#wGross').value), p = num($('#wPct').value) / 100, fee = num($('#wFee').value), fxv = num($('#wFx').value), sp = num($('#wSpread').value) / 100, auto = $('#wTaxMode').value === 'auto';
  const firm = g * (1 - p), mine = g * p, usdt = Math.max(0, mine - fee), brut = usdt * fxv, spc = brut * sp, afterSp = brut - spc;
  const mes = ($('#wDate').value || today()).slice(0, 7), prev = saques().filter(x => x.date.slice(0, 7) === mes).reduce((s, x) => s + (x.base || 0), 0), base = mine * fxv;
  const tax = auto ? irMes(prev + base) - irMes(prev) : 0, net = afterSp - tax;
  return { g, p, fee, fx: fxv, sp, firm, mine, usdt, brut, spc, tax, net, base, prev, auto };
}
function wShow() {
  const c = wCalc();
  $('#wNet').textContent = brl(c.net);
  $('#wNetUsd').textContent = c.g > 0 ? `${fmt(c.usdt)} em USDT · você fica com ${Math.round(c.net / (c.g * c.fx || 1) * 100)}% do valor pedido` : '';
  const rows = [
    ['Saque pedido na mesa', fmt(c.g), 'tot'], [`Parte da mesa (${Math.round((1 - c.p) * 100)}%)`, '−' + fmt(c.firm), 'sub'], [`Sua parte (${Math.round(c.p * 100)}%)`, fmt(c.mine), 'tot'],
    ['Taxa da rede ERC-20', '−' + fmt(c.fee), 'sub'], ['USDT que chega na Coinbase', fmt(c.usdt), 'tot'],
    [`Convertido a R$ ${c.fx.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`, brl(c.brut), 'tot'], [`Taxa na venda do USDT (${(c.sp * 100).toLocaleString('pt-BR')}%)`, '−' + brl(c.spc), 'sub'],
    ...(c.auto && c.prev > 0 ? [[`Já recebido no mês (para o imposto): ${brl(c.prev)}`, '', 'info']] : []),
    ...(c.auto ? [[c.tax > 0 ? `Imposto (carnê-leão, ${Math.round(c.tax / (c.base || 1) * 1000) / 10}% deste saque)` : `Imposto (carnê-leão): isento, o mês soma ${brl(c.prev + c.base)}`, c.tax > 0 ? '−' + brl(c.tax) : 'R$ 0,00', c.tax > 0 ? 'sub' : 'info']] : []),
    ['Líquido no seu bolso', brl(c.net), 'tot']
  ].filter(r => !(r[2] === 'sub' && /−(\$|R\$ )0,00$/.test(r[1])));
  $('#wSteps').innerHTML = rows.map(r => `<div class="${r[2]}"><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('');
}
function wInit() { const w = wcfg(); $('#wPct').value = w.pct; $('#wFee').value = w.fee; $('#wFx').value = w.fx; $('#wSpread').value = w.spread; $('#wTaxMode').value = w.taxMode; }
function rSaques() {
  const masters = contas().filter(isMaster), cur = $('#wAcc').value;
  $('#wAcc').innerHTML = (masters.length ? masters : contas()).map(c => `<option value="${esc(c.id)}">${esc(accName(c))}${c.nm ? ' · #' + esc(c.nm) : ''}</option>`).join('') + '<option value="">Sem conta</option>';
  if (cur !== '' && [...$('#wAcc').options].some(o => o.value === cur)) $('#wAcc').value = cur;
  if (!$('#wGross').value) $('#wGross').value = 100;
  if (!$('#wDate').value) $('#wDate').value = today();
  wShow();
  const list = saques().slice().sort((a, b) => b.date.localeCompare(a.date));
  const tU = list.reduce((s, x) => s + num(x.usdt), 0), tR = list.reduce((s, x) => s + num(x.net), 0), tG = list.reduce((s, x) => s + num(x.gross), 0), tT = list.reduce((s, x) => s + num(x.tax), 0);
  $('#wKpis').innerHTML = kpiHTML([['Saques', String(list.length)], ['Total pedido', fmt(tG)], ['Seu líquido em USDT', fmt(tU), 'pos'], ['No bolso em R$', brl(tR), 'pos'], ['Imposto (carnê-leão)', brl(tT)]]);
  $('#wEmpty').hidden = list.length > 0; $('#wTbl').hidden = !list.length;
  $('#wTbl tbody').innerHTML = list.map(x => { const c = contas().find(a => a.id === x.contaId);
    return `<tr><td>${esc(dLong(x.date))}<br><small class="mute">${c ? esc(accName(c)) : 'sem conta'} · ${fmt(num(x.usdt))} USDT · dólar ${esc(num(x.fx).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }))}</small></td><td class="n">${fmt(num(x.gross))}</td><td class="n pos">${brl(num(x.net))}</td><td class="n"><button type="button" class="danger" data-wdel="${esc(x.id)}" aria-label="Apagar saque" title="Apagar">✕</button></td></tr>`; }).join('');
}
let wst;
function wPersist() { cfg.wd = { pct: num($('#wPct').value), fee: num($('#wFee').value), fx: num($('#wFx').value), spread: num($('#wSpread').value), taxMode: $('#wTaxMode').value }; clearTimeout(wst); wst = setTimeout(() => DB.saveSettings({ ...cfg }).catch(() => {}), 900); }
['#wGross', '#wPct', '#wFee', '#wFx', '#wSpread', '#wTaxMode', '#wDate'].forEach(s => $(s).addEventListener(s === '#wTaxMode' ? 'change' : 'input', () => { wShow(); if (s !== '#wGross' && s !== '#wDate') wPersist(); }));
async function wRate(quiet) {
  const info = $('#wRateInfo');
  try {
    info.textContent = 'Buscando cotação…';
    const r = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL', { cache: 'no-store' }), d = await r.json(), q = d && d.USDBRL, v = q && parseFloat(q.bid);
    if (!v) throw 0;
    $('#wFx').value = v.toFixed(4); wPersist(); wShow(); if (view === 'painel') render();
    info.textContent = 'Dólar comercial agora: R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 4 }) + '.';
  } catch (e) { info.textContent = quiet ? '' : 'Não consegui buscar a cotação. Digite o valor do dólar.'; }
}
$('#wRate').onclick = () => wRate(false);
$('#wSave').onclick = async () => {
  const c = wCalc(), date = $('#wDate').value;
  if (!(c.g > 0) || !date) { toast('Informe o valor e a data do saque.'); return; }
  const item = { id: uid(), contaId: $('#wAcc').value, date, gross: c.g, pct: c.p * 100, fee: c.fee, usdt: c.usdt, fx: c.fx, spread: c.sp * 100, base: c.base, tax: c.tax, net: c.net };
  const old = saques(); cfg.saques = [...old, item];
  if (await save('Saque registrado.')) { $('#wGross').value = ''; render(); } else cfg.saques = old;
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-wdel]'); if (!b) return;
  const old = saques(); cfg.saques = old.filter(x => x.id !== b.dataset.wdel);
  if (await save('Saque apagado.')) render(); else cfg.saques = old;
});

/* ── planejamento ── */
function rPlano() {
  $('#pPreset').innerHTML = presetOptions();
  if (!$('#pData').value) $('#pData').value = kAdd(today(), 7);
  const t = today(), L = planos().slice().sort((a, b) => a.data.localeCompare(b.data)), fut = L.filter(p => p.data >= t);
  const sum = a => a.reduce((x, p) => x + num(p.preco), 0), mes = t.slice(0, 7), nextM = kAdd(mes + '-28', 5).slice(0, 7);
  $('#pKpis').innerHTML = kpiHTML([['Compras planejadas', String(fut.length)], ['Total previsto', fmt(sum(fut)), 'neg', brl(sum(fut) * fx())], ['Ainda neste mês', fmt(sum(fut.filter(p => p.data.startsWith(mes))))], ['No próximo mês', fmt(sum(fut.filter(p => p.data.startsWith(nextM))))], ['Próximos 30 dias', fmt(sum(fut.filter(p => p.data <= kAdd(t, 30))))]]);
  $('#planEmpty').hidden = L.length > 0;
  $('#planList').innerHTML = L.map(p => `<div class="op plan ${p.data < t ? 'late' : ''}"><span class="d">${esc(dShort(p.data))}${p.data < t ? '<br><b class="neg" style="font-size:12px">atrasada</b>' : ''}</span><span class="m">${esc(p.mesa)} ${esc(p.modelo)} <span>${p.tam ? k$(p.tam) : ''}</span>${p.nota ? `<br><span>${esc(p.nota)}</span>` : ''}</span><span class="r"><b class="neg">−${fmt(num(p.preco))}</b><span class="pbtn"><button type="button" data-pbuy="${esc(p.id)}">Comprei</button><button type="button" class="danger" data-pdel="${esc(p.id)}" aria-label="Tirar do plano">✕</button></span></span></div>`).join('');
  const byM = {}; fut.forEach(p => { const k = p.data.slice(0, 7); byM[k] = (byM[k] || 0) + num(p.preco); });
  const ks = Object.keys(byM).sort(), mx = Math.max(1, ...Object.values(byM));
  $('#pBars').innerHTML = ks.length ? ks.map(k => `<div class="brow"><span>${esc(mName(k))}</span><div class="tr"><div class="fl" style="left:0;width:${byM[k] / mx * 100}%;background:var(--loss)"></div></div><span>${fmt0(byM[k])}</span></div>`).join('') : '<p class="help">Nada planejado ainda.</p>';
}
$('#pPreset').onchange = e => { const v = e.target.value; if (!v) return; const [i, j] = v.split('|').map(Number), [m, mo, , sz] = PRESETS[i]; $('#pMesa').value = m; $('#pModelo').value = mo; $('#pTam').value = sz[j][0]; $('#pPreco').value = sz[j][1]; $('#pPreco').dataset.f = PRESETS[i][2]; };
$('#pAdd').onclick = async () => {
  const mesa = $('#pMesa').value.trim(), data = $('#pData').value, q = Math.max(1, Math.min(20, Math.round(num($('#pQtd').value) || 1)));
  if (!mesa || !data) { toast('Informe a mesa e a data.'); return; }
  const base = { mesa, modelo: $('#pModelo').value.trim(), tam: num($('#pTam').value), preco: num($('#pPreco').value), data, nota: $('#pNota').value.trim(), fases: num($('#pPreco').dataset.f) || (/1-step|1 step/i.test($('#pModelo').value) ? 1 : 2) };
  const old = planos(); cfg.planos = [...old, ...Array.from({ length: q }, () => ({ id: uid(), ...base }))];
  if (await save(q > 1 ? `${q} compras adicionadas ao plano.` : 'Adicionada ao plano.')) { $('#pNota').value = ''; $('#pQtd').value = 1; render(); } else cfg.planos = old;
};
document.addEventListener('click', async e => {
  const d = e.target.closest('[data-pdel]'), b = e.target.closest('[data-pbuy]'), n = e.target.closest('[data-plan]');
  if (n && !d && !b) { location.hash = 'planejamento'; return; }
  if (d) { const old = planos(); cfg.planos = old.filter(p => p.id !== d.dataset.pdel); if (await save('Tirada do plano.')) render(); else cfg.planos = old; }
  if (b) { const p = planos().find(x => x.id === b.dataset.pbuy); if (!p) return;
    const old = { contas: contas(), planos: planos() };
    cfg.contas = [...old.contas, { id: uid(), mesa: p.mesa, modelo: p.modelo, fases: p.fases || 2, tam: p.tam, preco: p.preco, compra: today(), status: 'f1', notas: p.nota || '' }];
    cfg.planos = old.planos.filter(x => x.id !== p.id);
    if (await save('Conta cadastrada. Ajuste o preço pago se usou cupom.')) { render(); openAcc(cfg.contas[cfg.contas.length - 1].id); } else Object.assign(cfg, old); }
});

/* ── calendário ── */
function events() {
  const ev = [];
  contas().forEach(c => { const n = accName(c);
    if (c.compra) ev.push({ k: c.compra, t: 'buy', v: -num(c.preco), txt: `Compra · ${n}`, id: c.id });
    if (fases(c) === 2 && c.f1) ev.push({ k: c.f1, t: 'ok', txt: `Fase 1 aprovada · ${n}`, id: c.id });
    if (fases(c) === 2 && c.f2) ev.push({ k: c.f2, t: 'ok', txt: `Fase 2 aprovada · ${n}`, id: c.id });
    if (c.mdate) ev.push({ k: c.mdate, t: 'ok', txt: `Virou financiada · ${n}`, id: c.id });
    if (c.fim && !ativa(c)) ev.push({ k: c.fim, t: 'bad', txt: `${ST[c.status]} · ${n}`, id: c.id });
    if (num(c.reemb) && c.mdate) {} });
  saques().forEach(s => { const c = contas().find(a => a.id === s.contaId); ev.push({ k: s.date, t: 'pay', v: num(s.usdt), txt: `Saque · ${c ? accName(c) : 'sem conta'} · ${brl(num(s.net))}` }); });
  planos().forEach(p => ev.push({ k: p.data, t: 'plan', v: -num(p.preco), txt: `Planejada · ${p.mesa} ${p.modelo} ${p.tam ? k$(p.tam) : ''}` }));
  return ev;
}
function rCal() {
  const ev = events(), m = calM, first = m + '-01', t = today();
  $('#calTitle').textContent = mLong(m);
  const inM = ev.filter(e => e.k.startsWith(m)), sum = (f) => inM.filter(f).reduce((a, e) => a + (e.v || 0), 0);
  $('#calKpis').innerHTML = kpiHTML([['Saques no mês', fmt(sum(e => e.t === 'pay')), 'pos', `${inM.filter(e => e.t === 'pay').length} ${inM.filter(e => e.t === 'pay').length === 1 ? 'saque' : 'saques'}`], ['Compras no mês', fmt(-sum(e => e.t === 'buy')), 'neg', `${inM.filter(e => e.t === 'buy').length} ${inM.filter(e => e.t === 'buy').length === 1 ? 'conta' : 'contas'}`], ['Planejado no mês', fmt(-sum(e => e.t === 'plan'))], ['Resultado do mês', sfmt(sum(e => e.t === 'pay' || e.t === 'buy')), sum(e => e.t === 'pay' || e.t === 'buy') >= 0 ? 'pos' : 'neg'], ['Aprovações no mês', String(inM.filter(e => e.t === 'ok').length)]]);
  const w0 = (kDate(first).getUTCDay() + 6) % 7; let start = kAdd(first, -w0), h = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(d => `<div class="h">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) { const k = kAdd(start, i); if (i >= 35 && !k.startsWith(m)) break;
    const de = ev.filter(e => e.k === k), pay = de.filter(e => e.t === 'pay').reduce((a, e) => a + e.v, 0), buy = de.filter(e => e.t === 'buy').reduce((a, e) => a + e.v, 0);
    h += `<button type="button" class="eday ${k.startsWith(m) ? '' : 'out'} ${k === t ? 'today' : ''} ${k === calDay ? 'sel' : ''} ${pay ? 'g' : ''}" data-day="${k}"><span class="n">${+k.slice(8)}</span>${pay ? `<span class="v pos">+${fmt0(pay)}</span>` : ''}${buy ? `<span class="v neg">${fmt0(buy)}</span>` : ''}<span class="dots">${de.map(e => `<i class="d-${e.t}"></i>`).join('')}</span></button>`; }
  $('#cal').innerHTML = h;
  const dl = ev.filter(e => e.k === calDay);
  $('#dayTitle').textContent = cap(kDate(calDay).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'UTC' }));
  $('#dayList').innerHTML = dl.length ? dl.map(e => `<div class="op" ${e.id ? `data-acc="${esc(e.id)}"` : ''}><span class="d"><i class="dot2 d-${e.t}"></i></span><span class="m">${esc(e.txt)}</span><span class="r">${e.v ? `<b class="${e.v > 0 ? 'pos' : 'neg'}">${sfmt(e.v)}</b>` : ''}</span></div>`).join('') : '<p class="empty">Nada neste dia.</p>';
}
$('#cal').onclick = e => { const b = e.target.closest('[data-day]'); if (b) { calDay = b.dataset.day; rCal(); } };
$('#calPrev').onclick = () => { calM = kAdd(calM + '-01', -1).slice(0, 7); rCal(); };
$('#calNext').onclick = () => { calM = kAdd(calM + '-28', 5).slice(0, 7); rCal(); };
$('#calToday').onclick = () => { calM = today().slice(0, 7); calDay = today(); rCal(); };

/* ── ajustes ── */
$('#logout').onclick = async () => { await DB.signOut(); location.replace('index.html'); };
$('#savePw').onclick = async () => { const p = $('#newPw').value; if (p.length < 8) { toast('Use pelo menos 8 caracteres.'); return; } try { await DB.setPassword(p); $('#newPw').value = ''; toast('Senha trocada.'); } catch (e) { toast('Não consegui trocar a senha.'); } };
$('#export').onclick = () => { const blob = new Blob([JSON.stringify({ app: 'diario-mesas', exported: new Date().toISOString(), settings: cfg }, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'diario-mesas-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); };
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const d = JSON.parse(await f.text()), s = d.settings || d; if (!s || typeof s !== 'object' || !(s.contas || s.saques || s.planos)) { toast('Esse arquivo não é um backup do diário.'); return; }
    const old = cfg; cfg = { ...cfg, contas: s.contas || [], saques: s.saques || [], planos: s.planos || [], wd: s.wd || cfg.wd };
    if (await save('Backup restaurado.')) { wInit(); render(); } else cfg = old;
  } catch (x) { toast('Não consegui ler esse arquivo.'); }
};

/* ── navegação e início ── */
function route() { const h = location.hash.slice(1); view = TITLES[h] ? h : 'painel'; render(); window.scrollTo(0, 0); }
window.addEventListener('hashchange', route);
function fillLists() { const ms = [...new Set([...PRESETS.map(p => p[0]), ...contas().map(c => c.mesa)].filter(Boolean))], mo = [...new Set([...PRESETS.map(p => p[1]), ...contas().map(c => c.modelo)].filter(Boolean))]; $('#dlMesas').innerHTML = ms.map(x => `<option value="${esc(x)}">`).join(''); $('#dlModelos').innerHTML = mo.map(x => `<option value="${esc(x)}">`).join(''); }
(async () => {
  const s = await DB.session().catch(() => null);
  if (!s) { location.replace('index.html'); return; }
  $('#who').textContent = s.email;
  if (s.demo) note('Modo demonstração: os dados ficam só neste navegador.');
  try { const st = await DB.loadSettings(); if (st) cfg = st; } catch (e) { note('Não consegui carregar seus dados agora. Atualize a página para tentar de novo.'); }
  fillLists(); wInit(); route(); wRate(true);
})();
}
