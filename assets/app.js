{
/* ── utilidades ── */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sfmt = n => (n > 0 ? '+' : '') + fmt(n);
const num = v => { const n = parseFloat(String(v ?? '').replace(/[\s ]/g, '').replace(/,(?=\d+$)/, '.')); return isFinite(n) ? n : 0; };
const TZ = 'America/Sao_Paulo', DAY = 86400000;
const keyOf = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: TZ });
const hourOf = ms => +new Date(ms).toLocaleString('en-US', { timeZone: TZ, hour: '2-digit', hour12: false }) % 24;
const timeOf = ms => new Date(ms).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const kDate = k => new Date(k + 'T12:00:00Z');
const kAdd = (k, d) => new Date(kDate(k).getTime() + d * DAY).toISOString().slice(0, 10);
const dow = k => kDate(k).getUTCDay();
const monday = k => { const w = dow(k); return kAdd(k, w === 0 ? -6 : 1 - w); };
const dShort = k => kDate(k).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const STRATS = ['Reversão', 'Tendência', '3 movimentos', 'Teste', 'Outro'];
const DEF = { start: 5000, targetPct: 6, dailyPct: 3, maxPct: 6, pv: 20, groupMin: 5, srvOff: 2, name: 'FundingPips 2 Step Pro · Fase 1' };
let cfg = { ...DEF }, trades = [], view = 'painel', period = 'month', calView = 'month', cur = keyOf(Date.now()), editOp = null, q = '';
const F = { strat: '', grade: '', dir: '', plan: '', sym: '' };

const toast = t => { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 3200); };
const note = (t, ok) => { const n = $('#note'); n.textContent = t || ''; n.hidden = !t; n.className = 'note' + (ok ? ' ok' : ''); };

/* ── operações (entradas próximas viram uma só) ── */
const net = t => num(t.profit) + num(t.comm) + num(t.swap);
const riskOf = t => num(t.sl) > 0 ? Math.abs(num(t.op) - num(t.sl)) * num(t.vol) * cfg.pv : 0;
function ops() {
  const s = [...trades].sort((a, b) => a.ot - b.ot), out = [];
  for (const t of s) {
    const g = out[out.length - 1];
    if (g && g.sym === t.sym && g.type === t.type && t.ot - g.ot <= cfg.groupMin * 60000) g.ts.push(t);
    else out.push({ sym: t.sym, type: t.type, ot: t.ot, ts: [t] });
  }
  return out.map(g => {
    const ts = g.ts, vol = ts.reduce((a, t) => a + num(t.vol), 0), f = ts[0], ct = Math.max(...ts.map(t => num(t.ct)));
    return {
      id: ts.map(t => t.pos).join(','), ts, sym: g.sym, type: g.type, ot: g.ot, ct, vol,
      op: ts.reduce((a, t) => a + num(t.op) * num(t.vol), 0) / (vol || 1), sl: num(f.sl), tp: num(f.tp), cp: num(ts[ts.length - 1].cp),
      net: ts.reduce((a, t) => a + net(t), 0), risk: ts.reduce((a, t) => a + riskOf(t), 0),
      strat: f.strat || '', grade: f.grade || '', candle: f.candle || '', plan: f.plan || '', notes: f.notes || '', key: keyOf(ct)
    };
  });
}
const pass = o => (!F.strat || (F.strat === '-' ? !o.strat : o.strat === F.strat)) && (!F.grade || (F.grade === '-' ? !o.grade : o.grade === F.grade)) && (!F.dir || o.type === F.dir) && (!F.plan || o.plan === F.plan) && (!F.sym || o.sym === F.sym);
const stats = v => v.filter(o => o.strat !== 'Teste' || F.strat === 'Teste');
function periodRange() {
  const t = keyOf(Date.now());
  if (period === 'month') return [t.slice(0, 8) + '01', t.slice(0, 8) + '31'];
  if (period === '30') return [kAdd(t, -29), t];
  if (period === '90') return [kAdd(t, -89), t];
  return ['0000-00-00', '9999-99-99'];
}
const inRange = (o, [a, b]) => o.key >= a && o.key <= b;

function summary(v) {
  const w = v.filter(o => o.net > 0), l = v.filter(o => o.net < 0), tot = v.reduce((a, o) => a + o.net, 0);
  const Rs = v.filter(o => o.risk > 0).map(o => o.net / o.risk);
  const gw = w.reduce((a, o) => a + o.net, 0), gl = -l.reduce((a, o) => a + o.net, 0);
  const days = {}; v.forEach(o => days[o.key] = (days[o.key] || 0) + o.net); const dv = Object.values(days);
  let st = 0, mxL = 0, sw = 0, mxW = 0;
  [...v].sort((a, b) => a.ot - b.ot).forEach(o => { st = o.net < 0 ? st + 1 : 0; mxL = Math.max(mxL, st); sw = o.net > 0 ? sw + 1 : 0; mxW = Math.max(mxW, sw); });
  return { n: v.length, w: w.length, l: l.length, tot, wr: v.length ? w.length / v.length : null, avgR: Rs.length ? Rs.reduce((a, b) => a + b, 0) / Rs.length : null, totR: Rs.reduce((a, b) => a + b, 0),
    pf: gl ? gw / gl : (gw ? Infinity : null), avgW: w.length ? gw / w.length : null, avgL: l.length ? -gl / l.length : null,
    best: dv.length ? Math.max(...dv) : null, worst: dv.length ? Math.min(...dv) : null, days: dv.length, mxL, mxW };
}
const kpiHTML = items => items.map(([a, b, c, d]) => `<div class="kpi"><small>${a}</small><b class="${c || ''}">${esc(b)}</b>${d ? `<i>${esc(d)}</i>` : ''}</div>`).join('');
const pct = x => x == null ? '–' : Math.round(x * 100) + '%';
const rr = x => x == null ? '–' : x.toFixed(2) + 'R';
const pfs = x => x == null ? '–' : x === Infinity ? '∞' : x.toFixed(2);
const sgn = x => x == null ? '' : x >= 0 ? 'pos' : 'neg';

/* ── gráficos ── */
const charts = {};
const css = n => getComputedStyle(document.body).getPropertyValue(n).trim();
function drawEq(svg, v) {
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const s = [...v].sort((a, b) => a.ct - b.ct), pts = [0]; let b = 0; s.forEach(o => { b += o.net; pts.push(b); });
  const lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), p = 10, lw = 54;
  const x = i => lw + (W - lw - p) * (pts.length > 1 ? i / (pts.length - 1) : 0), y = v => p + (H - p * 2) * (1 - (v - lo) / ((hi - lo) || 1));
  const line = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const col = b >= 0 ? css('--win') : css('--loss');
  const ticks = [hi, (hi + lo) / 2, lo].map(t => `<text x="${lw - 8}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="${css('--mute')}">${esc(sfmt(Math.round(t)).replace(',00', ''))}</text>`).join('');
  svg.innerHTML = `<defs><linearGradient id="ge${svg.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".22"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>`
    + `<line x1="${lw}" x2="${W - p}" y1="${y(0)}" y2="${y(0)}" stroke="${css('--line')}"/>` + ticks
    + `<path d="${line}L${x(pts.length - 1)},${y(0)}L${x(0)},${y(0)}Z" fill="url(#ge${svg.id})"/><path d="${line}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>`
    + (s.length ? '' : `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="13" fill="${css('--mute')}">Sem operações no período</text>`);
}
function drawDays(svg, v) {
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const by = {}; v.forEach(o => by[o.key] = (by[o.key] || 0) + o.net);
  const ks = Object.keys(by).sort(), vals = ks.map(k => by[k]), mx = Math.max(1, ...vals.map(Math.abs)), p = 10, lb = 20;
  const mid = (H - lb) / 2, bw = Math.min(34, (W - p * 2) / Math.max(1, ks.length) * .7), step = (W - p * 2) / Math.max(1, ks.length);
  svg.innerHTML = `<line x1="${p}" x2="${W - p}" y1="${mid}" y2="${mid}" stroke="${css('--line')}"/>` + ks.map((k, i) => {
    const h = Math.abs(vals[i]) / mx * (mid - p), cx = p + step * (i + .5);
    return `<rect x="${cx - bw / 2}" y="${vals[i] >= 0 ? mid - h : mid}" width="${bw}" height="${Math.max(1, h)}" rx="4" fill="${vals[i] >= 0 ? css('--win') : css('--loss')}"><title>${esc(dShort(k))}: ${esc(sfmt(vals[i]))}</title></rect>`
      + (ks.length <= 16 ? `<text x="${cx}" y="${H - 4}" text-anchor="middle" font-size="11" fill="${css('--mute')}">${+k.slice(8)}</text>` : '');
  }).join('') + (ks.length ? '' : `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="13" fill="${css('--mute')}">Sem operações no período</text>`);
}
const ro = new ResizeObserver(es => es.forEach(e => charts[e.target.id] && charts[e.target.id]()));
['cEq', 'cDay'].forEach(id => ro.observe($('#' + id)));

/* ── calendário ── */
function calHTML(all, a, b, mode, small) {
  const by = {}; all.forEach(o => { (by[o.key] = by[o.key] || { n: 0, v: 0 }); by[o.key].n++; by[o.key].v += o.net; });
  const mx = Math.max(1, ...Object.values(by).map(x => Math.abs(x.v))), today = keyOf(Date.now());
  const cell = (k, out) => { const x = by[k], n = +k.slice(8), cls = `day${out ? ' out' : ''}${k === today ? ' today' : ''}`;
    if (!x) return `<button class="${cls}" data-k="${k}"><span class="n">${n}</span></button>`;
    return `<button class="${cls} ${x.v >= 0 ? 'g' : 'r'}" style="--a:${Math.round(14 + Math.abs(x.v) / mx * 30)}%" data-k="${k}"><span class="n">${n}</span><span><span class="v ${x.v >= 0 ? 'pos' : 'neg'}">${esc(sfmt(x.v))}</span><br><span class="t">${x.n} ${x.n > 1 ? 'operações' : 'operação'}</span></span></button>`; };
  let h = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'].map(d => `<div class="h">${d}</div>`).join('') + '<div class="h hw">Semana</div>';
  let k = monday(a); const end = mode === 'week' ? a : b;
  while (k <= end) {
    let wv = 0, wn = 0;
    for (let i = 0; i < 5; i++) { const dk = kAdd(k, i), out = mode === 'month' && dk.slice(0, 7) !== a.slice(0, 7); h += cell(dk, out); if (by[dk] && !out) { wv += by[dk].v; wn += by[dk].n; } }
    h += `<div class="wk"><span class="n">Total</span><span><span class="v ${wv >= 0 ? 'pos' : 'neg'}">${wn ? esc(sfmt(wv)) : '–'}</span><br><span class="n">${wn} op.</span></span></div>`;
    k = kAdd(k, 7);
  }
  return `<div class="cal${small ? ' small' : ''}">${h}</div>`;
}
function calRange() {
  if (calView === 'day') return [cur, cur];
  if (calView === 'week') { const m = monday(cur); return [m, kAdd(m, 6)]; }
  const f = cur.slice(0, 8) + '01', d = kDate(f);
  return [f, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10)];
}

/* ── listas ── */
const opRow = o => { const R = o.risk ? o.net / o.risk : null;
  return `<div class="op" data-id="${esc(o.id)}" tabindex="0"><span class="d">${esc(dShort(o.key))} · ${esc(timeOf(o.ot))}</span>
  <span class="m"><span class="pill ${o.type === 'buy' ? 'pc' : 'pv'}">${o.type === 'buy' ? 'Compra' : 'Venda'}</span>${esc(o.strat || 'Sem estratégia')}${o.grade ? ' · ' + esc(o.grade) : ''}${o.ts.length > 1 ? `<span class="tag">${o.ts.length} entradas</span>` : ''}${o.plan === 'Não' ? '<span class="tag">fora do plano</span>' : ''}<br><span>${esc(o.sym)} · ${o.vol.toFixed(2)} lote · stop ${o.sl ? Math.abs(o.op - o.sl).toFixed(1) + ' pts' : '–'}</span></span>
  <span class="r"><b class="${o.net >= 0 ? 'pos' : 'neg'}">${esc(sfmt(o.net))}</b><small>${R === null ? '' : R.toFixed(2) + 'R'}</small></span></div>`; };
const emptyMsg = () => `<div class="empty">${trades.length ? 'Nenhuma operação com esses filtros neste período.' : 'Nenhuma operação ainda. Use o botão Importar com o arquivo do robô, o relatório do MT5 ou um backup.'}</div>`;
function bars(el, rows) {
  const mx = Math.max(1, ...rows.map(r => Math.abs(r[1])));
  $(el).innerHTML = rows.map(([l, v, n]) => { const w = Math.abs(v) / mx * 50;
    return `<div class="brow"><span>${esc(l)}</span><span class="tr"><span class="zero"></span><span class="fl" style="${v >= 0 ? `left:50%;width:${w}%;background:var(--win)` : `right:50%;width:${w}%;background:var(--loss)`}"></span></span><span class="${v >= 0 ? 'pos' : 'neg'}">${n ? esc(sfmt(v)) : '–'}</span></div>`; }).join('');
}
function groupTable(v, keyFn, label) {
  const g = {}; v.forEach(o => { const k = keyFn(o); (g[k] = g[k] || []).push(o); });
  const rows = Object.entries(g).map(([k, a]) => [k, summary(a)]).sort((x, y) => y[1].tot - x[1].tot);
  if (!rows.length) return '<div class="empty">Sem dados no período.</div>';
  return `<table><thead><tr><th>${label}</th><th class="n">Op.</th><th class="n">Acerto</th><th class="n">R médio</th><th class="n">Resultado</th></tr></thead><tbody>` +
    rows.map(([k, s]) => `<tr style="cursor:default"><td>${esc(k)}</td><td class="n">${s.n}</td><td class="n">${pct(s.wr)}</td><td class="n ${sgn(s.avgR)}">${rr(s.avgR)}</td><td class="n ${sgn(s.tot)}"><b>${esc(sfmt(s.tot))}</b></td></tr>`).join('') + '</tbody></table>';
}

/* ── render ── */
function fillSel(sel, first, items, val) {
  const s = $(sel), h = `<option value="">${first}</option>` + items.map(i => Array.isArray(i) ? `<option value="${esc(i[0])}">${esc(i[1])}</option>` : `<option>${esc(i)}</option>`).join('');
  if (s.dataset.h !== h) { s.innerHTML = h; s.dataset.h = h; } s.value = val;
}
const TITLES = { painel: 'Painel', calendario: 'Calendário', trades: 'Trades', relatorios: 'Relatórios', saques: 'Saques', ajustes: 'Ajustes' };
function render() {
  $$('.view').forEach(s => s.hidden = s.id !== 'v-' + view);
  $$('#tabs a, #bottom a').forEach(a => a.classList.toggle('on', a.dataset.v === view));
  $('#vtitle').textContent = TITLES[view];
  $('#acct').textContent = cfg.name || '';
  $('#period').hidden = view === 'calendario' || view === 'ajustes' || view === 'saques';
  $('.filters').hidden = view === 'ajustes' || view === 'saques';
  $$('#period button').forEach(b => b.classList.toggle('on', b.dataset.p === period));
  fillSel('#fSym', 'Todos os ativos', [...new Set(trades.map(t => t.sym).filter(Boolean))].sort(), F.sym);
  fillSel('#fStrat', 'Todas as estratégias', [...STRATS, ['-', 'Sem estratégia']], F.strat);
  const all = ops(), fl = all.filter(pass), pr = periodRange(), pv = stats(fl.filter(o => inRange(o, pr)));
  ({ painel: () => rPainel(all, fl, pv), calendario: () => rCal(fl), trades: () => rTrades(fl.filter(o => inRange(o, pr))), relatorios: () => rRep(pv), saques: rSaques, ajustes: rAjustes })[view]();
}
function rPainel(all, fl, pv) {
  const bal = cfg.start + all.reduce((a, o) => a + o.net, 0), pnl = bal - cfg.start;
  const tgt = cfg.start * (1 + cfg.targetPct / 100), flo = cfg.start * (1 - cfg.maxPct / 100), pos = x => Math.max(0, Math.min(100, (x - flo) / (tgt - flo) * 100));
  $('#bal').textContent = fmt(bal); const c = $('#chg'); c.textContent = sfmt(pnl) + ' na fase'; c.className = pnl >= 0 ? 'pos' : 'neg';
  $('#dot').style.left = pos(bal) + '%'; $('#start').style.left = pos(cfg.start) + '%'; $('#floor').textContent = fmt(flo); $('#target').textContent = fmt(tgt);
  $('#room').textContent = 'folga de ' + fmt(Math.max(0, bal - flo)); $('#left').textContent = bal >= tgt ? 'meta batida' : 'faltam ' + fmt(tgt - bal);
  const s = summary(pv);
  $('#kpis').innerHTML = kpiHTML([['Resultado líquido', sfmt(s.tot), sgn(s.tot), s.days + (s.days === 1 ? ' dia operado' : ' dias operados')], ['Taxa de acerto', pct(s.wr), '', s.w + ' gains · ' + s.l + ' losses'],
    ['Fator de lucro', pfs(s.pf)], ['R médio', rr(s.avgR), sgn(s.avgR), 'total ' + s.totR.toFixed(1) + 'R'], ['Gain médio', s.avgW == null ? '–' : sfmt(s.avgW), 'pos'], ['Loss médio', s.avgL == null ? '–' : sfmt(s.avgL), 'neg']]);
  charts.cEq = () => drawEq($('#cEq'), pv); charts.cDay = () => drawDays($('#cDay'), pv); charts.cEq(); charts.cDay();
  const t = keyOf(Date.now()), f = t.slice(0, 8) + '01';
  $('#miniTitle').textContent = cap(kDate(f).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }));
  $('#miniCal').innerHTML = calHTML(fl, f, t.slice(0, 8) + '31', 'month', true);
  const r = [...pv].sort((a, b) => b.ot - a.ot).slice(0, 6);
  $('#recent').innerHTML = r.length ? r.map(opRow).join('') : emptyMsg();
}
function rCal(fl) {
  const [a, b] = calRange(), v = fl.filter(o => o.key >= a && o.key <= b), s = summary(stats(v));
  const d = kDate(cur), T = calView === 'month' ? d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : calView === 'week' ? 'Semana de ' + dShort(a) : d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'short', timeZone: 'UTC' });
  $('#calTitle').textContent = cap(T);
  $$('#calViews button').forEach(x => x.classList.toggle('on', x.dataset.v === calView));
  $('#calKpis').innerHTML = kpiHTML([['Resultado', sfmt(s.tot), sgn(s.tot)], ['Operações', s.n], ['Taxa de acerto', pct(s.wr)], ['R médio', rr(s.avgR), sgn(s.avgR)], ['Melhor dia', s.best == null ? '–' : sfmt(s.best), sgn(s.best)], ['Pior dia', s.worst == null ? '–' : sfmt(s.worst), sgn(s.worst)]]);
  $('#cal').innerHTML = calView === 'day' ? `<div class="card"><b>Limite de perda diária:</b> ${fmt(cfg.start * cfg.dailyPct / 100)}</div>` : calHTML(fl, a, b, calView);
  const r = [...v].sort((x, y) => y.ot - x.ot); $('#calList').innerHTML = r.length ? r.map(opRow).join('') : emptyMsg();
}
function rTrades(v) {
  const qq = q.trim().toLowerCase();
  const r = [...v].filter(o => !qq || [o.notes, o.sym, o.strat, o.grade, o.candle].join(' ').toLowerCase().includes(qq)).sort((a, b) => b.ot - a.ot);
  $('#tbl tbody').innerHTML = r.map(o => { const R = o.risk ? o.net / o.risk : null;
    return `<tr data-id="${esc(o.id)}"><td>${esc(o.key.slice(8)+'/'+o.key.slice(5,7))}</td><td class="hide-sm">${esc(timeOf(o.ot))}</td><td class="hide-sm">${esc(o.sym)}</td><td><span class="pill ${o.type === 'buy' ? 'pc' : 'pv'}">${o.type === 'buy' ? 'Compra' : 'Venda'}</span></td><td>${esc(o.strat || '–')}${o.ts.length > 1 ? `<span class="tag">${o.ts.length}×</span>` : ''}</td><td class="hide-sm">${esc(o.grade || '–')}</td><td class="n hide-sm">${o.vol.toFixed(2)}</td><td class="n hide-sm">${o.sl ? Math.abs(o.op - o.sl).toFixed(1) : '–'}</td><td class="n ${sgn(R)}">${R == null ? '–' : R.toFixed(2)}</td><td class="n ${o.net >= 0 ? 'pos' : 'neg'}"><b>${esc(sfmt(o.net))}</b></td></tr>`; }).join('');
  $('#tblEmpty').innerHTML = r.length ? '' : emptyMsg();
}
function rRep(v) {
  const s = summary(v), hold = v.length ? v.reduce((a, o) => a + (o.ct - o.ot), 0) / v.length / 60000 : null;
  $('#repKpis').innerHTML = kpiHTML([['Resultado', sfmt(s.tot), sgn(s.tot)], ['Operações', s.n], ['Taxa de acerto', pct(s.wr)], ['Fator de lucro', pfs(s.pf)], ['Ganhos seguidos (máx.)', s.mxW], ['Perdas seguidas (máx.)', s.mxL, s.mxL >= 5 ? 'neg' : ''], ['Tempo médio na operação', hold == null ? '–' : hold >= 60 ? (hold / 60).toFixed(1) + ' h' : Math.round(hold) + ' min']]);
  $('#byStrat').innerHTML = groupTable(v, o => o.strat || 'Sem estratégia', 'Estratégia');
  $('#byGrade').innerHTML = groupTable(v, o => (o.grade ? 'Nota ' + o.grade : 'Sem nota') + (o.plan ? ' · plano: ' + o.plan : ''), 'Grupo');
  bars('#byDow', ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'].map((d, i) => { const x = v.filter(o => dow(keyOf(o.ot)) === i + 1); return [d, x.reduce((a, o) => a + o.net, 0), x.length]; }));
  const hs = [...new Set(v.map(o => hourOf(o.ot)))].sort((a, b) => a - b);
  bars('#byHour', (hs.length ? hs : [11, 12, 13]).map(h => { const x = v.filter(o => hourOf(o.ot) === h); return [String(h).padStart(2, '0') + 'h', x.reduce((a, o) => a + o.net, 0), x.length]; }));
  bars('#byDir', [['Compra', 'buy'], ['Venda', 'sell']].map(([l, t]) => { const x = v.filter(o => o.type === t); return [l, x.reduce((a, o) => a + o.net, 0), x.length]; }));
}
function rAjustes() {
  $$('[data-k]').forEach(i => { if (document.activeElement !== i) i.value = cfg[i.dataset.k] ?? ''; });
  $('#pwBox').hidden = $('#savePw').hidden = DB.demo();
}

/* ── edição ── */
const dlg = $('#dlg');
function openOp(id) {
  const o = ops().find(x => x.id === id); if (!o) return; editOp = o;
  $('#manual').hidden = true; $('#dDel').hidden = false; $('#dDel').textContent = 'Excluir';
  $('#dTitle').textContent = (o.type === 'buy' ? 'Compra' : 'Venda') + ' · ' + o.sym;
  $('#dSub').textContent = cap(kDate(o.key).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'UTC' })) + ' · ' + timeOf(o.ot) + ' às ' + timeOf(o.ct) + (o.ts.length > 1 ? ' · ' + o.ts.length + ' entradas' : '');
  const f = [['Entrada' + (o.ts.length > 1 ? ' média' : ''), o.op.toFixed(2)], ['Stop', o.sl ? o.sl.toFixed(2) : '–'], ['Alvo', o.tp ? o.tp.toFixed(2) : '–'], ['Saída', o.cp.toFixed(2)], ['Lote', o.vol.toFixed(2)], ['Risco', o.risk ? fmt(o.risk) : '–'], ['Resultado', sfmt(o.net)], ['R', o.risk ? (o.net / o.risk).toFixed(2) + 'R' : '–'], ['Stop em pontos', o.sl ? Math.abs(o.op - o.sl).toFixed(1) : '–']];
  $('#dFacts').hidden = false; $('#dFacts').innerHTML = f.map(([a, b]) => `<div><small>${a}</small><b>${esc(b)}</b></div>`).join('');
  fillAnn(o); dlg.showModal();
}
function fillAnn(o) {
  $('#eStrat').innerHTML = '<option value="">Sem estratégia</option>' + STRATS.map(s => `<option>${s}</option>`).join('');
  $('#eStrat').value = o.strat; $('#eGrade').value = o.grade; $('#eCandle').value = o.candle; $('#ePlan').value = o.plan; $('#eNotes').value = o.notes;
}
$('#add').onclick = () => {
  editOp = null; $('#manual').hidden = false; $('#dFacts').hidden = true; $('#dDel').hidden = true;
  $('#dTitle').textContent = 'Adicionar trade'; $('#dSub').textContent = 'Para operações que não vieram do MT5.';
  $('#mDate').value = keyOf(Date.now()); ['mOp', 'mSl', 'mCp', 'mPnl'].forEach(i => $('#' + i).value = '');
  fillAnn({ strat: '', grade: '', candle: '', plan: '', notes: '' }); dlg.showModal();
};
$('#dClose').onclick = () => dlg.close();
$('#dDel').onclick = async () => {
  const b = $('#dDel'); if (b.textContent !== 'Confirmar exclusão') { b.textContent = 'Confirmar exclusão'; return; }
  try { await DB.deleteTrades(editOp.ts.map(t => String(t.pos))); trades = trades.filter(t => !editOp.ts.includes(t)); dlg.close(); render(); toast('Operação excluída.'); }
  catch (e) { toast('Não consegui excluir. Tente de novo.'); }
};
$('#dform').addEventListener('submit', async e => {
  e.preventDefault(); const b = $('#dSave'); b.disabled = true;
  const ann = { strat: $('#eStrat').value, grade: $('#eGrade').value, candle: $('#eCandle').value, plan: $('#ePlan').value, notes: $('#eNotes').value.slice(0, 4000) };
  try {
    let list;
    if (editOp) list = editOp.ts.map(t => ({ ...t, ...ann }));
    else {
      const [hh, mm] = ($('#mTime').value || '12:00').split(':').map(Number), d = $('#mDate').value;
      const ot = Date.parse(`${d}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00-03:00`);
      if (!d || !isFinite(ot)) throw new Error('data');
      list = [{ pos: 'm' + Date.now(), sym: $('#mSym').value.trim() || 'NDX100', type: $('#mDir').value, vol: num($('#mVol').value) || 0.01, ot, ct: ot + 60000,
        op: num($('#mOp').value), sl: num($('#mSl').value), tp: 0, cp: num($('#mCp').value), profit: num($('#mPnl').value), comm: 0, swap: 0, src: 'manual', ...ann }];
    }
    await DB.upsertTrades(list);
    for (const t of list) { const i = trades.findIndex(x => String(x.pos) === String(t.pos)); i < 0 ? trades.push(t) : trades[i] = t; }
    dlg.close(); render(); toast('Salvo.');
  } catch (x) { toast(x.message === 'data' ? 'Informe a data.' : 'Não consegui salvar. Confira a conexão e tente de novo.'); }
  b.disabled = false;
});
document.addEventListener('click', e => { const r = e.target.closest('.op,[data-id]'); if (r && r.dataset.id && !e.target.closest('dialog')) openOp(r.dataset.id); });
document.addEventListener('keydown', e => { const r = e.target.closest && e.target.closest('.op'); if (r && e.key === 'Enter') openOp(r.dataset.id); });
document.addEventListener('click', e => { const d = e.target.closest('.day'); if (d) { cur = d.dataset.k; calView = 'day'; location.hash = 'calendario'; render(); } });

/* ── navegação e filtros ── */
function route() { const h = location.hash.slice(1); view = TITLES[h] ? h : 'painel'; render(); window.scrollTo(0, 0); }
window.addEventListener('hashchange', route);
$$('#period button').forEach(b => b.onclick = () => { period = b.dataset.p; render(); });
$$('#calViews button').forEach(b => b.onclick = () => { calView = b.dataset.v; render(); });
$('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#today').onclick = () => { cur = keyOf(Date.now()); render(); };
function step(s) {
  if (calView === 'day') { cur = kAdd(cur, s); while (dow(cur) === 0 || dow(cur) === 6) cur = kAdd(cur, s); }
  else if (calView === 'week') cur = kAdd(cur, 7 * s);
  else { const d = kDate(cur); cur = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + s, 1, 12)).toISOString().slice(0, 10); }
  render();
}
[['#fStrat', 'strat'], ['#fGrade', 'grade'], ['#fDir', 'dir'], ['#fPlan', 'plan'], ['#fSym', 'sym']].forEach(([s, k]) => $(s).onchange = e => { F[k] = e.target.value; render(); });
$('#q').addEventListener('input', e => { q = e.target.value; render(); });

/* ── ajustes ── */
let st;
$$('[data-k]').forEach(i => i.addEventListener('input', () => {
  const k = i.dataset.k; cfg[k] = k === 'name' ? i.value : num(i.value);
  clearTimeout(st); st = setTimeout(() => DB.saveSettings({ ...cfg }).then(() => toast('Ajustes salvos.')).catch(() => toast('Não consegui salvar os ajustes.')), 800);
}));
$('#logout').onclick = async () => { await DB.signOut(); location.replace('index.html'); };
$('#savePw').onclick = async () => {
  const p = $('#newPw').value; if (p.length < 8) { toast('Use pelo menos 8 caracteres.'); return; }
  try { await DB.setPassword(p); $('#newPw').value = ''; toast('Senha trocada.'); } catch (e) { toast('Não consegui trocar a senha.'); }
};
$('#export').onclick = () => {
  const blob = new Blob([JSON.stringify({ app: 'diario-de-trades', exported: new Date().toISOString(), settings: cfg, trades }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'diario-trades-' + keyOf(Date.now()) + '.json'; document.body.appendChild(a); a.click(); a.remove();
};

/* ── importação ── */
const utc = s => { const m = String(s).trim().match(/(\d{4})[.\-/](\d{2})[.\-/](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : NaN; };
function parseCSV(txt) {
  const L = txt.split(/\r?\n/).filter(x => x.trim()); if (!L.length) return [];
  const h = L[0].split(';').map(x => x.trim().toLowerCase()), ix = n => h.indexOf(n); if (ix('position') < 0) return [];
  return L.slice(1).map(l => { const c = l.split(';'), g = n => c[ix(n)];
    return { pos: String(g('position')).trim(), sym: String(g('symbol') || '').trim(), type: String(g('type') || '').trim().toLowerCase(), vol: num(g('volume')), ot: utc(g('open_time_utc')), op: num(g('open_price')), sl: num(g('sl')), tp: num(g('tp')), ct: utc(g('close_time_utc')), cp: num(g('close_price')), profit: num(g('profit')), comm: num(g('commission')), swap: num(g('swap')), src: 'robô' };
  }).filter(t => t.pos && isFinite(t.ot) && isFinite(t.ct));
}
function parseReport(txt) {
  const doc = new DOMParser().parseFromString(txt, 'text/html'), off = cfg.srvOff * 3600000, out = [];
  for (const tr of doc.querySelectorAll('tr')) {
    const c = [...tr.cells].map(td => td.textContent.trim());
    if (c.length >= 13 && /^(buy|sell)$/i.test(c[3]) && /^\d{4}\.\d{2}\.\d{2}/.test(c[0]) && /^\d{4}\.\d{2}\.\d{2}/.test(c[8]))
      out.push({ pos: c[1], sym: c[2], type: c[3].toLowerCase(), vol: num(c[4]), ot: utc(c[0]) - off, op: num(c[5]), sl: num(c[6]), tp: num(c[7]), ct: utc(c[8]) - off, cp: num(c[9]), comm: num(c[10]), swap: num(c[11]), profit: num(c[12]), src: 'relatório' });
  }
  return out;
}
function parseJSON(txt) { const d = JSON.parse(txt), arr = Array.isArray(d) ? d : d.trades || []; if (d.settings && typeof d.settings === 'object') parseJSON.settings = d.settings; return arr.filter(t => t && t.pos != null); }
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const buf = new Uint8Array(await f.arrayBuffer());
    const enc = buf[0] === 0xFF && buf[1] === 0xFE ? 'utf-16le' : buf[0] === 0xFE && buf[1] === 0xFF ? 'utf-16be' : 'utf-8';
    const txt = new TextDecoder(enc).decode(buf).replace(/^﻿/, '');
    parseJSON.settings = null;
    const rows = /^\s*[[{]/.test(txt) ? parseJSON(txt) : /<t[rd][\s>]/i.test(txt) ? parseReport(txt) : parseCSV(txt);
    if (!rows.length) { toast('Não encontrei operações nesse arquivo.'); return; }
    const keep = ['strat', 'grade', 'candle', 'plan', 'notes'], merged = [];
    let n = 0, u = 0;
    for (const r of rows) {
      const old = trades.find(t => String(t.pos) === String(r.pos)), base = { strat: '', grade: '', candle: '', plan: '', notes: '' };
      if (old) keep.forEach(k => { if (old[k] && !r[k]) r[k] = old[k]; });
      const t = { ...base, ...(old || {}), ...r };
      if (old && JSON.stringify(old) === JSON.stringify(t)) continue;
      merged.push(t); old ? u++ : n++;
    }
    note('Importando…', true);
    if (merged.length) await DB.upsertTrades(merged);
    if (parseJSON.settings) { cfg = { ...DEF, ...parseJSON.settings }; await DB.saveSettings(cfg); }
    trades = await DB.loadTrades(); note('');
    render(); toast(`Pronto: ${n} novas e ${u} atualizadas.`);
  } catch (x) { note(''); toast('Não consegui importar esse arquivo.'); }
};


/* ── saques ── */
const brl = n => (n < 0 ? '-' : '') + 'R$ ' + Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const WD = { pct: 80, fee: 3, fx: 5.4, spread: 0.6, taxMode: 'auto' };
const wcfg = () => { const w = { ...WD, ...(cfg.wd || {}) }; if (w.spread === 1.5) w.spread = 0.6; if (!w.taxMode) w.taxMode = 'auto'; return w; };
/* IRPF mensal 2026 (Lei 15.270/2025): tabela progressiva + redutor até R$ 7.350 */
function irMes(b) {
  if (b <= 0) return 0;
  const r = b; b = Math.max(0, b - 607.20); /* desconto simplificado mensal */
  const t = b <= 2428.80 ? 0 : b <= 2826.65 ? b * .075 - 182.16 : b <= 3751.05 ? b * .15 - 394.16 : b <= 4664.68 ? b * .225 - 675.49 : b * .275 - 908.73;
  const red = r <= 5000 ? 312.89 : r <= 7350 ? 978.62 - .133145 * r : 0;
  return Math.max(0, t - Math.max(0, red));
}
const todayKey = () => keyOf(Date.now());
function wCalc() {
  const g = num($('#wGross').value), p = num($('#wPct').value) / 100, fee = num($('#wFee').value), fx = num($('#wFx').value), sp = num($('#wSpread').value) / 100, auto = $('#wTaxMode').value === 'auto';
  const firm = g * (1 - p), mine = g * p, usdt = Math.max(0, mine - fee), brut = usdt * fx, spc = brut * sp, afterSp = brut - spc;
  const mes = ($('#wDate').value || todayKey()).slice(0, 7), prev = (cfg.saques || []).filter(x => x.date.slice(0, 7) === mes).reduce((s, x) => s + (x.base || 0), 0), base = mine * fx;
  const tax = auto ? irMes(prev + base) - irMes(prev) : 0, net = afterSp - tax;
  return { g, p, fee, fx, sp, firm, mine, usdt, brut, spc, tax, net, base, prev, auto, mes };
}
function wShow() {
  const c = wCalc();
  $('#wNet').textContent = brl(c.net);
  $('#wNetUsd').textContent = c.g > 0 ? `${fmt(c.usdt)} em USDT · você fica com ${Math.round(c.g ? c.net / (c.g * c.fx || 1) * 100 : 0)}% do valor pedido` : '';
  const rows = [
    ['Saque pedido na mesa', fmt(c.g), 'tot'],
    [`Parte da mesa (${Math.round((1 - c.p) * 100)}%)`, '−' + fmt(c.firm), 'sub'],
    [`Sua parte (${Math.round(c.p * 100)}%)`, fmt(c.mine), 'tot'],
    ['Taxa da rede ERC-20', '−' + fmt(c.fee), 'sub'],
    ['USDT que chega na Coinbase', fmt(c.usdt), 'tot'],
    [`Convertido a R$ ${c.fx.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`, brl(c.brut), 'tot'],
    [`Taxa na venda do USDT (${(c.sp * 100).toLocaleString('pt-BR')}%)`, '−' + brl(c.spc), 'sub'],
    ...(c.auto && c.prev > 0 ? [[`Já recebido no mês (para o imposto): ${brl(c.prev)}`, '', 'info']] : []),
    ...(c.auto ? [[c.tax > 0 ? `Imposto (carnê-leão, ${Math.round(c.tax / (c.base || 1) * 1000) / 10}% deste saque)` : `Imposto (carnê-leão): isento, o mês soma ${brl(c.prev + c.base)}`, c.tax > 0 ? '−' + brl(c.tax) : 'R$ 0,00', c.tax > 0 ? 'sub' : 'info']] : []),
    ['Líquido no seu bolso', brl(c.net), 'tot']
  ].filter(r => !(r[2] === 'sub' && /−(\$|R\$ )0,00$/.test(r[1])));
  $('#wSteps').innerHTML = rows.map(r => `<div class="${r[2]}"><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('');
}
function wInit() { const w = wcfg(); $('#wPct').value = w.pct; $('#wFee').value = w.fee; $('#wFx').value = w.fx; $('#wSpread').value = w.spread; $('#wTaxMode').value = w.taxMode; }
function rSaques() {
  if (!$('#wGross').value) { const prof = trades.reduce((a, t) => a + net(t), 0); $('#wGross').value = prof > 50 ? prof.toFixed(2) : 100; }
  if (!$('#wDate').value) $('#wDate').value = todayKey();
  wShow();
  const list = (cfg.saques || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const tU = list.reduce((s, x) => s + x.usdt, 0), tR = list.reduce((s, x) => s + x.net, 0), tG = list.reduce((s, x) => s + x.gross, 0);
  const tT = list.reduce((s, x) => s + (x.tax || 0), 0);
  $('#wKpis').innerHTML = kpiHTML([['Saques', String(list.length)], ['Total pedido', fmt(tG)], ['Seu líquido em USDT', fmt(tU), 'pos'], ['No bolso em R$', brl(tR), 'pos'], ['Imposto (carnê-leão)', brl(tT)]]);
  $('#wEmpty').hidden = list.length > 0;
  $('#wTbl').hidden = !list.length;
  $('#wTbl tbody').innerHTML = list.map(x => `<tr><td>${esc(dShort(x.date))} ${esc(x.date.slice(0, 4))}<br><small class="mute">${fmt(x.usdt)} USDT · dólar ${esc(x.fx.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }))}</small></td><td class="n">${fmt(x.gross)}</td><td class="n pos">${brl(x.net)}</td><td class="n"><button type="button" class="danger" data-wdel="${esc(x.id)}" aria-label="Apagar saque" title="Apagar">✕</button></td></tr>`).join('');
}
let wst;
function wPersist() {
  cfg.wd = { pct: num($('#wPct').value), fee: num($('#wFee').value), fx: num($('#wFx').value), spread: num($('#wSpread').value), taxMode: $('#wTaxMode').value };
  clearTimeout(wst); wst = setTimeout(() => DB.saveSettings({ ...cfg }).catch(() => {}), 900);
}
['#wGross', '#wPct', '#wFee', '#wFx', '#wSpread', '#wTaxMode', '#wDate'].forEach(s => $(s).addEventListener(s === '#wTaxMode' ? 'change' : 'input', () => { wShow(); if (s !== '#wGross' && s !== '#wDate') wPersist(); }));
async function wRate(quiet) {
  const info = $('#wRateInfo');
  try {
    info.textContent = 'Buscando cotação…';
    const r = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL', { cache: 'no-store' }), d = await r.json(), q = d && d.USDBRL;
    const v = q && parseFloat(q.bid); if (!v) throw 0;
    $('#wFx').value = v.toFixed(4); wPersist(); wShow();
    info.textContent = 'Dólar comercial agora: R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 4 }) + '. A Coinbase usa a cotação dela, perto disso.';
  } catch (e) { info.textContent = quiet ? '' : 'Não consegui buscar a cotação. Digite o valor do dólar.'; }
}
$('#wRate').onclick = () => wRate(false);
$('#wSave').onclick = async () => {
  const c = wCalc(), date = $('#wDate').value;
  if (!(c.g > 0) || !date) { toast('Informe o valor e a data do saque.'); return; }
  const item = { id: Date.now().toString(36), date, gross: c.g, pct: c.p * 100, fee: c.fee, usdt: c.usdt, fx: c.fx, spread: c.sp * 100, base: c.base, tax: c.tax, net: c.net };
  cfg.saques = [...(cfg.saques || []), item];
  try { await DB.saveSettings({ ...cfg }); $('#wGross').value = ''; render(); toast('Saque registrado.'); } catch (e) { cfg.saques = cfg.saques.filter(x => x !== item); toast('Não consegui salvar. Tente de novo.'); }
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-wdel]'); if (!b) return;
  const id = b.dataset.wdel, old = cfg.saques || [];
  cfg.saques = old.filter(x => x.id !== id);
  try { await DB.saveSettings({ ...cfg }); render(); toast('Saque apagado.'); } catch (x) { cfg.saques = old; toast('Não consegui apagar.'); }
});

/* ── início ── */
(async () => {
  const s = await DB.session().catch(() => null);
  if (!s) { location.replace('index.html'); return; }
  $('#who').textContent = s.email;
  if (s.demo) note('Modo demonstração: os dados ficam só neste navegador.');
  try {
    const [st, tr] = await Promise.all([DB.loadSettings(), DB.loadTrades()]);
    if (st) cfg = { ...DEF, ...st }; trades = tr;
  } catch (e) { note('Não consegui carregar seus dados agora. Atualize a página para tentar de novo.'); }
  wInit(); route(); wRate(true);
})();
}
