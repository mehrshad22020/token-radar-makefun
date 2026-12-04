// Token Radar dashboard: renders window.RADAR (written by main.ts from the
// sealed snapshot) with no network. Board, detail view per protocol, filters,
// the live-token view, the methodology and a model sandbox that re-prices
// the board from the same snapshot figures.
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D || !D.rows) { document.getElementById('board').textContent = 'No radar data.'; return; }

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function fmtUSD(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function fmtPct(v) { if (v === null || v === undefined) return '—'; return (v > 0 ? '+' : '') + v.toFixed(1) + '%'; }
  function fmtAge(d) { if (d === null || d === undefined) return '—'; if (d < 30) return d + 'd'; if (d < 365) return Math.round(d / 30) + 'mo'; return (d / 365).toFixed(1) + 'y'; }
  function growthPctOf(r) { return (r.growth_multiplier - 1) / D.model.growth_weight * 100; }

  var state = { q: '', cat: '', chain: '', sort: 'rank', watchOnly: false, earlyOnly: false, view: 'board', gw: D.model.growth_weight, ms: 1, detail: null };

  /** The board rows with the sandbox's multipliers applied (defaults = the published model). */
  function pricedRows() {
    return D.rows.map(function (r) {
      var gp = growthPctOf(r);
      var gm = 1 + gp / 100 * state.gw;
      var implied = Math.max(1, Math.round(r.tvl_usd * r.category_multiple * state.ms * gm * r.maturity_multiplier * r.breadth_multiplier));
      return { r: r, implied: implied };
    });
  }

  /** The filtered, sorted board under the current controls. */
  function visibleRows() {
    var q = state.q.trim().toLowerCase();
    var list = pricedRows().filter(function (x) {
      var r = x.r;
      if (state.watchOnly && !r.on_watchlist) return false;
      if (state.earlyOnly && r.on_watchlist) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q) {
        var hay = (r.name + ' ' + r.slug + ' ' + (r.category || '') + ' ' + r.chains.join(' ')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var s = state.sort;
    list.sort(function (a, b) {
      if (s === 'tvl') return b.r.tvl_usd - a.r.tvl_usd;
      if (s === 'growth') return (b.r.change_7d || 0) - (a.r.change_7d || 0);
      if (s === 'age') return (b.r.age_days || 0) - (a.r.age_days || 0);
      if (s === 'name') return a.r.name < b.r.name ? -1 : 1;
      return a.implied - b.implied ? b.implied - a.implied : 0;
    });
    return list;
  }

  function tagFor(r) { return r.on_watchlist ? '<span class="tag w">Watchlist</span>' : '<span class="tag e">Early find</span>'; }

  function renderStats() {
    var top = D.rows[0];
    $('stats').innerHTML =
      '<div class="stat"><b>' + D.watchlist_size + '</b><span>protocols on the watchlist (TVL ≥ $50M, no token recorded)</span></div>' +
      '<div class="stat"><b>' + D.board_size + '</b><span>rows on the board — watchlist plus ' + D.early_size + ' early finds below the floor</span></div>' +
      '<div class="stat"><b>' + fmtUSD(D.total_implied_usd) + '</b><span>total implied launch value across the board</span></div>' +
      '<div class="stat"><b>' + fmtUSD(top.implied_value_usd) + '</b><span>rank 1: ' + esc(top.name) + ' — snapshot ' + esc(D.as_of) + '</span></div>';
    $('snapPill').textContent = 'Snapshot ' + D.as_of + ' · DefiLlama';
  }

  function renderSpot() {
    $('spot').innerHTML = D.rows.slice(0, 3).map(function (r) {
      return '<button type="button" class="card" data-slug="' + esc(r.slug) + '">' +
        '<span class="rk">Rank ' + r.rank + '</span><h3>' + esc(r.name) + '</h3>' +
        '<p class="cat">' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.slice(0, 2).join(', ')) + '</p>' +
        '<div class="val">' + fmtUSD(r.implied_value_usd) + '</div>' +
        '<div class="sub">TVL ' + fmtUSD(r.tvl_usd) + ' · 7d ' + fmtPct(r.change_7d) + ' · ' + (r.on_watchlist ? 'watchlist' : 'early find') + '</div></button>';
    }).join('');
  }

  function renderBoard() {
    var list = visibleRows();
    var max = list.length ? list[0].implied : 1;
    $('rows').innerHTML = list.map(function (x, i) {
      var r = x.r;
      var g = r.change_7d;
      var cls = g === null ? 'flat' : g > 0 ? 'up' : g < 0 ? 'down' : 'flat';
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (state.detail === r.slug ? 'sel' : '') + '">' +
        '<td class="rank">' + (state.sort === 'rank' ? r.rank : i + 1) + '</td>' +
        '<td><span class="pname">' + esc(r.name) + '</span>' + tagFor(r) + '<div class="psub">' + esc(r.slug) + '</div></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc(r.chains.slice(0, 2).join(', ')) + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') + '</td>' +
        '<td class="num">' + fmtUSD(r.tvl_usd) + '</td>' +
        '<td class="num ' + cls + '">' + fmtPct(g) + '</td>' +
        '<td class="num">' + fmtAge(r.age_days) + '</td>' +
        '<td class="num"><b>' + fmtUSD(x.implied) + '</b><div class="vbar"><i style="width:' + Math.max(3, Math.round(x.implied / max * 100)) + '%"></i></div></td>' +
        '<td>›</td></tr>';
    }).join('');
    $('count').textContent = list.length + ' of ' + D.board_size + ' protocols shown' +
      (state.gw !== D.model.growth_weight || state.ms !== 1 ? ' — sandbox model active (growth weight ' + state.gw.toFixed(2) + ', multiple ×' + state.ms.toFixed(2) + ')' : '');
  }

  /** Split a farm step into its action, cost and time for the chips. */
  function splitStep(s) {
    var m = s.match(/^(.*?) Cost: (.*?)\. Time: (.*?)\.?$/);
    return m ? { text: m[1], cost: m[2], time: m[3] } : { text: s, cost: '', time: '' };
  }

  /** The detail view for one protocol: metrics, the model breakdown, the farm plan. */
  function renderDetail(slug) {
    var r = null;
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === slug) { r = D.rows[i]; break; }
    var box = $('detail');
    if (!r) { box.hidden = true; state.detail = null; return; }
    state.detail = slug;
    var base = r.tvl_usd * r.category_multiple;
    var bars = [
      ['TVL × category multiple', base, fmtUSD(base) + '  (×' + r.category_multiple.toFixed(2) + ' · ' + r.category_comps + (r.category_comps === 1 ? ' comp' : ' comps') + ')', base / (D.rows[0].tvl_usd * D.rows[0].category_multiple)],
      ['Growth ×' + r.growth_multiplier.toFixed(2), r.growth_multiplier, fmtPct(growthPctOf(r)) + ' in 7 days', r.growth_multiplier / 1.4],
      ['Maturity ×' + r.maturity_multiplier.toFixed(2), r.maturity_multiplier, r.age_days === null ? 'listing date unknown' : r.age_days + ' days listed', r.maturity_multiplier / 1.15],
      ['Breadth ×' + r.breadth_multiplier.toFixed(2), r.breadth_multiplier, r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's'), r.breadth_multiplier / 1.12]
    ];
    box.innerHTML =
      '<h2>#' + r.rank + ' — ' + esc(r.name) + '</h2>' +
      '<p class="meta">' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.join(', ')) + ' · ' +
      (r.on_watchlist ? 'on the watchlist' : 'early find below the $50M floor') +
      ' · records no token in the snapshot (no market cap, no CoinGecko id, no symbol).</p>' +
      '<div class="dgrid">' +
      '<div><b>' + fmtUSD(r.implied_value_usd) + '</b><span>implied launch value</span></div>' +
      '<div><b>' + fmtUSD(r.tvl_usd) + '</b><span>total value locked</span></div>' +
      '<div><b>' + fmtPct(r.change_7d) + '</b><span>TVL change, 7 days</span></div>' +
      '<div><b>' + fmtAge(r.age_days) + '</b><span>tracked since ' + esc(r.listed_at || 'unknown') + '</span></div></div>' +
      '<div class="breakdown">' + bars.map(function (b) {
        return '<div class="brow"><span class="lab">' + esc(b[0]) + '</span>' +
          '<span class="btrack"><i style="width:' + Math.max(4, Math.round(b[3] * 100)) + '%"></i></span>' +
          '<span class="val">' + esc(b[2]) + '</span></div>';
      }).join('') + '</div>' +
      '<h3 class="sec">How to farm it</h3>' +
      '<ol class="steps">' + r.farm_steps.map(function (s) {
        var p = splitStep(s);
        return '<li>' + esc(p.text) + '<span class="chips"><span class="chip">Cost: <b>' + esc(p.cost) + '</b></span><span class="chip">Time: <b>' + esc(p.time) + '</b></span></span></li>';
      }).join('') + '</ol>' +
      '<p class="hint">Implied value is this entry\'s own claim, not a prediction that ' + esc(r.name) +
      ' issues a token. Never pay to claim anything: a real claim costs gas only, from the protocol\'s own site.</p>';
    box.hidden = false;
  }

  function renderLive() {
    $('liveRows').innerHTML = D.live.map(function (p) {
      return '<tr><td><span class="pname">' + esc(p.name) + '</span><div class="psub">' + esc(p.slug) + '</div></td>' +
        '<td>' + esc(p.category || '—') + '</td><td>' + esc(p.chains.slice(0, 2).join(', ')) + '</td>' +
        '<td class="num">' + fmtUSD(p.tvl_usd) + '</td>' +
        '<td class="num"><b>' + fmtUSD(p.mcap_usd || 0) + '</b></td>' +
        '<td class="num">' + fmtPct(p.change_7d) + '</td></tr>';
    }).join('');
  }

  function renderComparables() {
    $('compRows').innerHTML = D.comparables.map(function (c) {
      return '<tr><td>' + esc(c.category) + '</td><td class="num">' + c.comps + '</td>' +
        '<td class="num">' + c.median_multiple.toFixed(3) + '×</td><td class="num"><b>' + c.multiple.toFixed(3) + '×</b></td></tr>';
    }).join('');
  }

  function setView(v) {
    state.view = v;
    $('tabBoard').setAttribute('aria-selected', v === 'board' ? 'true' : 'false');
    $('tabLive').setAttribute('aria-selected', v === 'live' ? 'true' : 'false');
    $('tabMethod').setAttribute('aria-selected', v === 'method' ? 'true' : 'false');
    $('viewBoard').hidden = v !== 'board';
    $('controls').style.display = v === 'board' ? '' : 'none';
    $('count').style.display = v === 'board' ? '' : 'none';
    $('viewLive').hidden = v !== 'live';
    $('viewMethod').hidden = v !== 'method';
    if (v === 'live') renderLive();
    if (v === 'method') renderComparables();
  }

  function fillSelects() {
    var cats = {}, chains = {};
    D.rows.forEach(function (r) { if (r.category) cats[r.category] = 1; r.chains.forEach(function (c) { chains[c] = 1; }); });
    $('cat').innerHTML = '<option value="">All categories</option>' + Object.keys(cats).sort().map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
    $('chain').innerHTML = '<option value="">All chains</option>' + Object.keys(chains).sort().map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
  }

  $('q').addEventListener('input', function (e) { state.q = e.target.value; renderBoard(); });
  $('cat').addEventListener('change', function (e) { state.cat = e.target.value; renderBoard(); });
  $('chain').addEventListener('change', function (e) { state.chain = e.target.value; renderBoard(); });
  $('sort').addEventListener('change', function (e) { state.sort = e.target.value; renderBoard(); });
  $('watchOnly').addEventListener('change', function (e) { state.watchOnly = e.target.checked; if (e.target.checked) state.earlyOnly = false, $('earlyOnly').checked = false; renderBoard(); });
  $('earlyOnly').addEventListener('change', function (e) { state.earlyOnly = e.target.checked; if (e.target.checked) state.watchOnly = false, $('watchOnly').checked = false; renderBoard(); });
  $('tabBoard').addEventListener('click', function () { setView('board'); });
  $('tabLive').addEventListener('click', function () { setView('live'); });
  $('tabMethod').addEventListener('click', function () { setView('method'); });
  $('gw').addEventListener('input', function (e) { state.gw = parseFloat(e.target.value); $('gwOut').textContent = state.gw.toFixed(2); renderBoard(); });
  $('ms').addEventListener('input', function (e) { state.ms = parseFloat(e.target.value); $('msOut').textContent = state.ms.toFixed(2); renderBoard(); });
  $('resetModel').addEventListener('click', function () {
    state.gw = D.model.growth_weight; state.ms = 1;
    $('gw').value = state.gw; $('ms').value = 1;
    $('gwOut').textContent = state.gw.toFixed(2); $('msOut').textContent = '1.00';
    renderBoard();
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-slug]');
    if (!t) return;
    renderDetail(t.getAttribute('data-slug'));
    renderBoard();
    $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  fillSelects();
  renderStats();
  renderSpot();
  renderBoard();
  renderDetail(D.rows[0].slug);
  // Deep link: #detail=<slug> opens that protocol's detail on load.
  var m = (location.hash || '').match(/detail=([A-Za-z0-9._-]+)/);
  if (m) { renderDetail(m[1]); renderBoard(); }
})();
