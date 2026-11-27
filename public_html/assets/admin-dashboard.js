(function (root, factory) {
  'use strict';
  const dashboard = factory();
  if (typeof module === 'object' && module.exports) module.exports = dashboard;
  if (root && root.document) root.MegaboxDashboard = dashboard;
})(typeof window === 'object' ? window : null, function () {
  'use strict';

  const DAY = 86400000;
  const DEFAULT_ZONE = 'America/Sao_Paulo';
  const PALETTE = ['#730790', '#ac62c1', '#cda6dc', '#4c6579', '#ce9f5f', '#8a8499'];
  const calendarFormatters = new Map();
  const rows = value => Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
  const text = value => typeof value === 'string' ? value : '';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[character]));
  const number = value => value === null ? '—' : Number(value).toLocaleString('pt-BR');

  function calendarDay(year, month, day) {
    if (!Number.isInteger(year) || year < 1900 || year > 9999 || !Number.isInteger(month) || !Number.isInteger(day)) return null;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
      ? Math.floor(date.getTime() / DAY) : null;
  }

  function timestamp(value) {
    if (value === undefined || value === null || value === '') return null;
    let milliseconds;
    if (Object.prototype.toString.call(value) === '[object Date]') milliseconds = value.getTime();
    else if (typeof value === 'number') milliseconds = value;
    else if (typeof value === 'object') {
      const seconds = value.seconds ?? value._seconds;
      const nanos = value.nanoseconds ?? value._nanoseconds ?? 0;
      if (typeof seconds !== 'number' || !Number.isFinite(seconds) || typeof nanos !== 'number' || !Number.isFinite(nanos)) return null;
      milliseconds = seconds * 1000 + nanos / 1000000;
    } else if (typeof value === 'string') {
      const prefix = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T|$)/);
      if (prefix && calendarDay(Number(prefix[1]), Number(prefix[2]), Number(prefix[3])) === null) return null;
      milliseconds = Date.parse(value);
    } else return null;
    return Number.isFinite(milliseconds) && !Number.isNaN(new Date(milliseconds).getTime()) ? milliseconds : null;
  }

  function dayOf(value, timeZone = DEFAULT_ZONE) {
    const literal = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (literal) return calendarDay(Number(literal[1]), Number(literal[2]), Number(literal[3]));
    const instant = timestamp(value);
    if (instant === null) return null;
    try {
      if (!calendarFormatters.has(timeZone)) calendarFormatters.set(timeZone, new Intl.DateTimeFormat('pt-BR', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'}));
      const parts = calendarFormatters.get(timeZone).formatToParts(new Date(instant));
      const part = name => Number(parts.find(item => item.type === name)?.value);
      return calendarDay(part('year'), part('month'), part('day'));
    } catch (_) { return null; }
  }

  function etaDay(value, timeZone = DEFAULT_ZONE) {
    if (typeof value === 'string') {
      const brazilian = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (brazilian) return calendarDay(Number(brazilian[3]), Number(brazilian[2]), Number(brazilian[1]));
    }
    return dayOf(value, timeZone);
  }

  function pendingIssues(shipment) {
    const reports = rows(shipment?.issueReports).filter(issue => text(issue.description).trim()
      || Array.isArray(issue.photos) && issue.photos.some(photo => text(photo).trim()));
    // Preserve the published panel's fallback: legacy fields are used only
    // when there is no meaningful modern occurrence record.
    if (reports.length) return reports.filter(issue => !issue.resolved);
    return text(shipment?.issueDescription).trim()
      || Array.isArray(shipment?.issuePhotos) && shipment.issuePhotos.some(photo => text(photo).trim())
      ? [{id:'legacy-issue', resolved:false}] : [];
  }

  function finalStatuses(statuses) {
    return new Set(rows(statuses).filter(status => status.isFinal === true && text(status.name).trim()).map(status => status.name));
  }

  function isOverdue(shipment, statuses, {now = new Date(), timeZone = DEFAULT_ZONE} = {}) {
    const finals = finalStatuses(statuses);
    if (!finals.size) return null;
    const today = dayOf(now, timeZone), eta = etaDay(shipment?.eta, timeZone);
    if (today === null || eta === null) return false;
    return !finals.has(shipment?.status) && eta < today;
  }

  function accountGroups(clients) {
    const groups = new Map();
    clients.forEach(client => {
      const id = client.accountId || client.uid || client.id;
      if (typeof id !== 'string' || !id) return;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(client);
    });
    return [...groups].map(([id, branches]) => ({id, branches,
      main:branches.find(branch => branch.isMainBranch === true || branch.id === id) || branches[0]}));
  }

  function summarize(state = {}, {now = new Date(), timeZone = DEFAULT_ZONE} = {}) {
    const available = Object.fromEntries(['shipments', 'statuses', 'clients'].map(key => [key, state.loaded?.[key] === true]));
    const shipments = rows(state.shipments), clients = rows(state.clients), statuses = rows(state.statuses);
    const finals = finalStatuses(statuses);
    const progressKnown = available.shipments && available.statuses && finals.size > 0;
    const accounts = accountGroups(clients);
    const pendingByShipment = shipments.map(shipment => ({shipment, count:pendingIssues(shipment).length}));
    const issueShipmentIds = available.shipments ? pendingByShipment.filter(item => item.count > 0).map(item => item.shipment.id) : [];
    const today = dayOf(now, timeZone);
    const overdueIds = progressKnown && today !== null ? shipments.filter(shipment => {
      const eta = etaDay(shipment.eta, timeZone);
      return eta !== null && eta < today && !finals.has(shipment.status);
    }).map(shipment => shipment.id) : [];
    const unassigned = available.clients ? accounts.filter(account => !text(account.main.sellerId).trim()) : [];
    const unassignedIds = new Set(unassigned.map(account => account.id));
    const unassignedClientIds = available.clients ? clients.filter(client => unassignedIds.has(client.accountId || client.uid || client.id)).map(client => client.id) : [];
    const period = [7,30,90].includes(Number(state.dashboardDays)) ? Number(state.dashboardDays) : 30;
    const series = available.shipments && today !== null ? Array.from({length:period}, (_, index) => ({day:today-period+1+index, count:0})) : [];
    const seriesIndex = new Map(series.map(item => [item.day, item]));
    let invalidCreatedDates = 0;
    if (available.shipments) shipments.forEach(shipment => {
      const day = dayOf(shipment.createdAt, timeZone);
      if (day === null) invalidCreatedDates++;
      else if (seriesIndex.has(day)) seriesIndex.get(day).count++;
    });
    const statusCounts = new Map();
    if (available.shipments) shipments.forEach(shipment => {
      const name = text(shipment.status).trim() || 'Sem status';
      statusCounts.set(name, (statusCounts.get(name) || 0) + 1);
    });
    const distribution = [...statusCounts].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([name, count], index) => {
      const configured = statuses.find(status => status.name === name)?.color;
      return {name, count, color:/^#[a-f0-9]{6}$/i.test(configured || '') ? configured : PALETTE[index % PALETTE.length]};
    });
    return {
      available, period, timeZone, progressKnown,
      totalShipments:available.shipments ? shipments.length : null,
      inProgress:progressKnown ? shipments.filter(shipment => !finals.has(shipment.status)).length : null,
      completed:progressKnown ? shipments.filter(shipment => finals.has(shipment.status)).length : null,
      activeAccounts:available.clients ? accounts.filter(account => !account.main.status || account.main.status === 'Ativo').length : null,
      totalAccounts:available.clients ? accounts.length : null,
      clientUnits:available.clients ? clients.length : null,
      pendingIssues:available.shipments ? pendingByShipment.reduce((sum,item) => sum+item.count,0) : null,
      issueShipmentIds, overdueIds, unassignedClientIds,
      overdue:progressKnown ? overdueIds.length : null,
      unassignedAccounts:available.clients ? unassigned.length : null,
      series, periodShipments:available.shipments && today !== null ? series.reduce((sum,item) => sum+item.count,0) : null,
      invalidCreatedDates, distribution,
      recentShipments:available.shipments ? [...shipments].sort((a,b) => (timestamp(b.createdAt) ?? -Infinity) - (timestamp(a.createdAt) ?? -Infinity)).slice(0,5) : [],
      staleResources:['shipments','statuses','clients'].filter(key => available[key] && state.errors?.[key]),
    };
  }

  function render(state = {}, helpers = {}) {
    const esc = helpers.esc || escape;
    const glyph = helpers.icon || (() => '');
    const now = helpers.now || new Date();
    const summary = summarize(state, {now, timeZone:helpers.timeZone || DEFAULT_ZONE});
    const isAdmin = helpers.isAdmin === true;
    const action = helpers.button || ((label, kind, id = '', cls = '') => `<button type="button" class="btn ${esc(cls)}" data-action="${esc(kind)}"${id ? ` data-id="${esc(id)}"` : ''}${helpers.readOnly ? ' disabled aria-disabled="true"' : ''}>${esc(label)}</button>`);
    const dateLabel = day => new Date(day * DAY).toLocaleDateString('pt-BR', {timeZone:'UTC', day:'2-digit', month:'2-digit'});
    const dashboardLink = (label, tab, filter = '', cls = '') => `<button type="button" class="${esc(cls)}" data-dashboard-link="${esc(tab)}"${filter ? ` data-dashboard-filter="${esc(filter)}"` : ''}>${label}</button>`;
    const unavailable = copy => `<div class="dashboard-empty">${glyph('chart')}<p>${esc(copy)}</p></div>`;
    const staleHint = keys => summary.staleResources.some(key => keys.includes(key)) ? 'Última consulta disponível; atualização pendente.' : '';
    const count = value => esc(number(value));
    const firstName = text(helpers.user?.displayName).trim().split(/\s+/)[0].slice(0,48);
    const greeting = firstName ? `Olá, ${firstName}.` : 'Sua operação em um só lugar.';
    const updatedTime = timestamp(state.updatedAt);
    const updated = state.refreshing ? 'Atualizando dados…' : updatedTime !== null
      ? 'Consulta em ' + new Date(updatedTime).toLocaleString('pt-BR', {timeZone:summary.timeZone, day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'})
      : 'Registros carregados na consulta atual';
    const kpi = (label, value, foot, iconName, extra = '') => `<article class="overview-kpi ${extra}"><div class="overview-kpi-top"><span>${esc(label)}</span><span class="overview-kpi-icon">${glyph(iconName)}</span></div><strong class="overview-kpi-value">${count(value)}</strong><p class="overview-kpi-foot">${esc(value === null ? 'Dados indisponíveis no momento' : foot)}</p></article>`;

    function renderChart() {
      if (!summary.available.shipments || !summary.series.length) return unavailable('Não foi possível consultar os envios para este gráfico.');
      if (!summary.periodShipments) return unavailable('Nenhum envio com data de cadastro válida neste período.');
      const width = 640, height = 220, left = 34, top = 18, right = 18, bottom = 40;
      const chartW = width-left-right, chartH = height-top-bottom;
      const maximum = Math.max(1, ...summary.series.map(item => item.count));
      const tickMaximum = Math.max(2, Math.ceil(maximum / 2) * 2);
      const points = summary.series.map((item, index) => ({x:left+index/(summary.series.length-1)*chartW, y:top+chartH-item.count/tickMaximum*chartH, ...item}));
      const path = points.map((point,index) => `${index ? 'L' : 'M'}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
      const area = `${path} L${points[points.length-1].x.toFixed(2)},${top+chartH} L${left},${top+chartH} Z`;
      const grid = [0, tickMaximum/2, tickMaximum].map(value => {
        const y = top+chartH-value/tickMaximum*chartH;
        return `<line class="dashboard-chart-grid" x1="${left}" x2="${width-right}" y1="${y}" y2="${y}"/><text class="dashboard-chart-y" x="${left-9}" y="${y+4}" text-anchor="end">${value}</text>`;
      }).join('');
      const labels = [...new Set([0, Math.floor((points.length-1)/2), points.length-1])].map(index => `<text class="dashboard-chart-x" x="${points[index].x}" y="${height-12}" text-anchor="${index === 0 ? 'start' : index === points.length-1 ? 'end' : 'middle'}">${dateLabel(points[index].day)}</text>`).join('');
      return `<div class="dashboard-chart-wrap"><svg class="dashboard-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(`${summary.periodShipments} envios cadastrados nos últimos ${summary.period} dias, entre os registros carregados.`)}">${grid}<path class="dashboard-chart-area" d="${area}"/><path class="dashboard-chart-line" d="${path}"/>${points.filter(point => point.count > 0).map(point => `<circle class="dashboard-chart-dot" cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="3"><title>${esc(dateLabel(point.day))}: ${point.count} ${point.count === 1 ? 'envio' : 'envios'}</title></circle>`).join('')}${labels}</svg></div>`;
    }

    function renderDistribution() {
      if (!summary.available.shipments) return unavailable('A distribuição será exibida quando os envios estiverem disponíveis.');
      if (!summary.totalShipments) return unavailable('Os status das entregas aparecerão aqui após o primeiro envio.');
      const radius = 63, circumference = 2*Math.PI*radius;
      let offset = 0;
      const segments = summary.distribution.map(item => {
        const length = item.count/summary.totalShipments*circumference;
        const circle = `<circle cx="90" cy="90" r="${radius}" fill="none" stroke-width="18" stroke-dasharray="${length.toFixed(3)} ${circumference.toFixed(3)}" stroke-dashoffset="${(-offset).toFixed(3)}" transform="rotate(-90 90 90)" style="--status-color:${item.color};stroke:var(--status-color)"/>`;
        offset += length;
        return circle;
      }).join('');
      return `<div class="dashboard-status-layout"><div class="dashboard-donut-wrap"><svg class="dashboard-donut" viewBox="0 0 180 180" role="img" aria-label="Distribuição dos envios carregados por status">${segments}</svg><div class="dashboard-donut-total"><strong>${count(summary.totalShipments)}</strong><span>envios</span></div></div><ul class="dashboard-legend">${summary.distribution.map(item => `<li class="dashboard-legend-row"><span class="dashboard-legend-dot" style="--status-color:${item.color};background:var(--status-color)" aria-hidden="true"></span><span class="dashboard-legend-label">${esc(item.name)}</span><strong class="dashboard-legend-value">${count(item.count)}</strong></li>`).join('')}</ul></div>`;
    }

    function attention(label, description, value, tab, filter, iconName, type) {
      const inner = `<span class="dashboard-attention-icon">${glyph(iconName)}</span><span class="dashboard-attention-copy"><strong>${esc(label)}</strong><small>${esc(value === null ? 'Aguardando dados disponíveis' : description)}</small></span><strong class="dashboard-attention-count">${count(value)}</strong>`;
      return value === null ? `<div class="dashboard-attention-item is-neutral">${inner}</div>`
        : dashboardLink(inner, tab, filter, `dashboard-attention-item ${value > 0 ? type : 'is-neutral'}`);
    }

    function renderRecent() {
      if (!summary.available.shipments) return unavailable('Os envios recentes não puderam ser consultados.');
      if (!summary.recentShipments.length) return unavailable('Nenhum envio registrado. Use Registrar envio para começar.');
      return `<div class="table-scroll"><table class="data-table dashboard-recent-table"><thead><tr><th scope="col">Envio</th><th scope="col">Cliente / filial</th><th scope="col">Status</th><th scope="col">Cadastro</th><th scope="col"><span class="sr-only">Ação</span></th></tr></thead><tbody>${summary.recentShipments.map(shipment => {
        const client = helpers.clientName ? helpers.clientName(shipment) : shipment.clientName || shipment.clientCompany || shipment.clientBranchId || shipment.clientId || 'Cliente não identificado';
        const createdDay = dayOf(shipment.createdAt, summary.timeZone);
        const created = createdDay === null ? 'Data não informada' : new Date(createdDay * DAY).toLocaleDateString('pt-BR', {timeZone:'UTC'});
        const badge = helpers.statusBadge ? helpers.statusBadge(shipment.status || 'Sem status') : `<span class="badge">${esc(shipment.status || 'Sem status')}</span>`;
        const issue = pendingIssues(shipment).length > 0;
        return `<tr><td><strong class="dashboard-recent-code">${esc(shipment.code || shipment.id || 'Sem código')}</strong>${issue ? '<small class="subtext">Ocorrência pendente</small>' : ''}</td><td><span class="dashboard-recent-client">${esc(client)}</span></td><td>${badge}</td><td>${esc(created)}</td><td><button type="button" class="icon-button dashboard-recent-action" data-action="shipment-detail" data-id="${esc(shipment.id)}" aria-label="${esc('Ver detalhes do envio ' + (shipment.code || shipment.id))}" title="Ver detalhes">${glyph('eye')}</button></td></tr>`;
      }).join('')}</tbody></table></div>`;
    }

    const chartSubtitle = staleHint(['shipments']) || 'Cadastros por dia entre os registros carregados.';
    const periodControl = `<label class="dashboard-control"><span class="sr-only">Período do gráfico de envios</span><select data-dashboard-period aria-label="Período do gráfico de envios">${[7,30,90].map(days => `<option value="${days}"${summary.period === days ? ' selected' : ''}>Últimos ${days} dias</option>`).join('')}</select></label>`;
    const staleNote = summary.staleResources.length ? '<p class="dashboard-data-note">Parte dos indicadores mantém a última consulta. Confira os avisos de atualização acima.</p>' : '';
    const unknownStatusNote = summary.available.shipments && !summary.progressKnown ? '<p class="dashboard-data-note">Em andamento e previsões vencidas precisam dos status finais configurados e carregados.</p>' : '';
    return `<div class="dashboard-view">
      <section class="overview-hero" aria-labelledby="overview-welcome"><div class="overview-hero-copy"><p class="overview-hero-kicker">SUA OPERAÇÃO, CONECTADA</p><h2 id="overview-welcome">${esc(greeting)}</h2><p class="overview-hero-subtitle">Acompanhe entregas, clientes e prioridades da sua operação.</p><p class="overview-updated">${glyph('refresh')}<span>${esc(updated)}</span></p></div><img class="overview-hero-art" src="/assets/admin/overview-logistics.webp" alt="" width="720" height="480" decoding="async" aria-hidden="true"></section>
      <div class="dashboard-kpis">${kpi('Envios registrados',summary.totalShipments,staleHint(['shipments']) || 'Registros carregados na operação','truck','is-featured')}${kpi('Em andamento',summary.inProgress,staleHint(['shipments','statuses']) || 'Envios que ainda não têm status final','clock')}${kpi('Contas ativas',summary.activeAccounts,staleHint(['clients']) || `${number(summary.clientUnits)} unidades e filiais carregadas`,'users')}${kpi('Ocorrências pendentes',summary.pendingIssues,staleHint(['shipments']) || 'Ocorrências aguardando acompanhamento','document')}</div>
      ${staleNote}${unknownStatusNote}
      <div class="dashboard-grid"><section class="dashboard-panel dashboard-volume" aria-labelledby="dashboard-volume-title"><div class="dashboard-panel-header"><div class="dashboard-panel-copy"><h2 id="dashboard-volume-title">Movimento de envios</h2><p>${esc(chartSubtitle)}</p></div>${periodControl}</div><div class="dashboard-panel-body"><div class="dashboard-chart-summary"><strong>${count(summary.periodShipments)}</strong><span>envios no período</span></div>${renderChart()}${summary.invalidCreatedDates ? `<p class="dashboard-data-note">${summary.invalidCreatedDates} ${summary.invalidCreatedDates === 1 ? 'registro sem data válida não entra' : 'registros sem data válida não entram'} no gráfico.</p>` : ''}</div></section>
      <section class="dashboard-panel dashboard-status" aria-labelledby="dashboard-status-title"><div class="dashboard-panel-header"><div class="dashboard-panel-copy"><h2 id="dashboard-status-title">Status das entregas</h2><p>${esc(staleHint(['shipments']) || 'Distribuição dos registros carregados.')}</p></div></div><div class="dashboard-panel-body">${renderDistribution()}</div></section>
      <section class="dashboard-panel dashboard-recent" aria-labelledby="dashboard-recent-title"><div class="dashboard-panel-header"><div class="dashboard-panel-copy"><h2 id="dashboard-recent-title">Últimos envios</h2><p>Os cinco cadastros mais recentes da consulta.</p></div>${dashboardLink('Ver todos','shipments','','btn btn-small')}</div>${renderRecent()}</section>
      <section class="dashboard-panel dashboard-attention" aria-labelledby="dashboard-attention-title"><div class="dashboard-panel-header"><div class="dashboard-panel-copy"><h2 id="dashboard-attention-title">Precisa de atenção</h2><p>Prioridades para o próximo passo.</p></div></div><div class="dashboard-panel-body"><div class="dashboard-attention-list">${attention('Ocorrências abertas','Envios com ocorrência pendente',summary.available.shipments ? summary.issueShipmentIds.length : null,'shipments','issues','document','is-danger')}${attention('Previsão vencida','Envios não concluídos com previsão anterior a hoje',summary.overdue,'shipments','overdue','clock','is-warning')}${isAdmin ? attention('Contas sem vendedor','Cadastros que precisam de responsável comercial',summary.unassignedAccounts,'clients','unassigned','users','is-warning') : ''}</div></div></section></div>
      <section class="dashboard-shortcuts" aria-label="Acessos rápidos">${action('Cadastrar cliente','client-new','','dashboard-shortcut','users')}${dashboardLink(glyph('truck')+'<span>Acompanhar envios</span>','shipments','','dashboard-shortcut')}${isAdmin ? dashboardLink(glyph('chart')+'<span>Consultar relatórios</span>','reports','','dashboard-shortcut') : dashboardLink(glyph('users')+'<span>Minha carteira de clientes</span>','clients','','dashboard-shortcut')}</section>
      <p class="dashboard-data-note">Indicadores calculados sobre os registros carregados nesta consulta. O período selecionado se aplica ao gráfico de movimento de envios.</p>
    </div>`;
  }

  return {summarize, render, isOverdue, pendingIssues, timestamp, dayOf};
});
