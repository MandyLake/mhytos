/* =========================================================
   Mhytos — painel pessoal
   Agenda (mês/semana) • Tarefas por área • Páginas em blocos
   Tudo é salvo no localStorage deste navegador.
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Constantes ---------- */
  const STORAGE_KEY = 'mhytos:v1';
  const AREAS = [
    { id: 'trabalho',  name: 'Trabalho',  color: '#2f7a52', icon: '💼' },
    { id: 'faculdade', name: 'Faculdade', color: '#2d62b3', icon: '📚' },
    { id: 'freelas',   name: 'Freelas',   color: '#b0700a', icon: '🎨' },
    { id: 'pessoal',   name: 'Pessoal',   color: '#8f3a5c', icon: '🌿' },
  ];
  const AREA = Object.fromEntries(AREAS.map((a) => [a.id, a]));
  const WEEK_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const WEEK_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const EMOJIS = ['📄', '📚', '💼', '🎨', '🧠', '✨', '🗂️', '📝', '🎯', '💡', '🌱', '🏃', '🎬', '✈️', '💰', '❤️', '📈', '📦', '☕', '🎓', '🛍️', '📣', '🧾', '🏠'];
  const MKT = window.MhytosDates;

  const BLOCKS = [
    { type: 'text',     label: 'Texto',               hint: 'Parágrafo simples',  icon: 'Aa' },
    { type: 'h1',       label: 'Título 1',            hint: 'Atalho: #',          icon: 'H1' },
    { type: 'h2',       label: 'Título 2',            hint: 'Atalho: ##',         icon: 'H2' },
    { type: 'h3',       label: 'Título 3',            hint: 'Atalho: ###',        icon: 'H3' },
    { type: 'todo',     label: 'Lista de tarefas',    hint: 'Atalho: []',         icon: '☑' },
    { type: 'bullet',   label: 'Lista com marcadores', hint: 'Atalho: -',         icon: '•' },
    { type: 'numbered', label: 'Lista numerada',      hint: 'Atalho: 1.',         icon: '1.' },
    { type: 'quote',    label: 'Citação',             hint: 'Atalho: >',          icon: '❝' },
    { type: 'callout',  label: 'Destaque',            hint: 'Atalho: !',          icon: '💡' },
    { type: 'divider',  label: 'Divisor',             hint: 'Atalho: ---',        icon: '—' },
  ];
  const PLACEHOLDER = {
    text: 'Escreva algo ou digite “/” para comandos', h1: 'Título 1', h2: 'Título 2', h3: 'Título 3',
    todo: 'Tarefa', bullet: 'Item', numbered: 'Item', quote: 'Citação', callout: 'Escreva um destaque',
  };
  const MD_SHORTCUTS = [
    ['### ', 'h3'], ['## ', 'h2'], ['# ', 'h1'], ['- ', 'bullet'], ['* ', 'bullet'], ['1. ', 'numbered'],
    ['[] ', 'todo'], ['[ ] ', 'todo'], ['> ', 'quote'], ['! ', 'callout'],
  ];
  const LIST_TYPES = ['bullet', 'numbered', 'todo'];

  /* ---------- Utilidades ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const uid = () => Math.random().toString(36).slice(2, 10);
  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const firstOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
  const todayISO = () => toISO(new Date());
  const toMin = (t) => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const daysBetween = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 864e5);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const fmtShort = (iso) => { const d = fromISO(iso); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
  const svg = (paths, size = 16, sw = 2.2) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const ICON = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    cal: '<rect x="3" y="4.5" width="18" height="16" rx="3.5"/><path d="M3 9.5h18"/>',
    play: '<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  };

  function fmtDuration(min) {
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60), m = min % 60;
    return m ? `${h}h ${pad(m)}` : `${h}h`;
  }
  function relTime(ts) {
    const diff = Math.round((Date.now() - ts) / 60000);
    if (diff < 1) return 'agora';
    if (diff < 60) return `há ${diff} min`;
    if (diff < 1440) return `há ${Math.round(diff / 60)} h`;
    const d = new Date(ts);
    return `em ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  }
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 864e5 + 1) / 7);
  }
  function inDays(iso) {
    const n = daysBetween(todayISO(), iso);
    if (n === 0) return 'hoje';
    if (n === 1) return 'amanhã';
    return `em ${n} dias`;
  }

  // contentEditable "plaintext-only" evita colar formatação; cai para "true" se não houver suporte
  const CE = (() => {
    try {
      const d = document.createElement('div');
      d.contentEditable = 'plaintext-only';
      return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true';
    } catch { return 'true'; }
  })();

  /* ---------- Dados iniciais ---------- */
  const blk = (type, text = '', checked = false) => ({ id: uid(), type, text, checked });

  function seed() {
    const t = new Date();
    const d = (n) => toISO(addDays(t, n));
    const ev = (n, start, end, title, area, location = '') => ({ id: uid(), title, area, date: d(n), start, end, location, calendar: 'local' });
    const tk = (title, area, due, priority = 'normal', done = false) => ({ id: uid(), title, area, due, priority, done, doneAt: done ? Date.now() : null });

    const pages = [
      {
        id: uid(), icon: '✨', title: 'Boas-vindas ao Mhytos', area: null, updatedAt: Date.now(),
        blocks: [
          blk('h2', 'Seu painel de vida'),
          blk('text', 'Agenda, tarefas por área e páginas de anotação — tudo num lugar só. Os dados ficam salvos neste navegador.'),
          blk('callout', 'Digite “/” em uma linha vazia para escolher o tipo de bloco.'),
          blk('h3', 'Atalhos de Markdown'),
          blk('bullet', '“# ”, “## ” e “### ” viram títulos'),
          blk('bullet', '“- ” vira lista e “1. ” vira lista numerada'),
          blk('bullet', '“[] ” vira tarefa e “> ” vira citação'),
          blk('bullet', '“---” cria um divisor'),
          blk('divider'),
          blk('todo', 'Importar minha agenda (.ics)'),
          blk('todo', 'Criar uma página para cada área'),
          blk('todo', 'Explorar as datas de marketing na agenda', true),
        ],
      },
      {
        id: uid(), icon: '📚', title: 'Semestre — Faculdade', area: 'faculdade', updatedAt: Date.now() - 36e5,
        blocks: [
          blk('h2', 'Disciplinas'),
          blk('numbered', 'Interação Humano-Computador'),
          blk('numbered', 'Estatística Aplicada'),
          blk('numbered', 'Design de Sistemas'),
          blk('h2', 'Entregas'),
          blk('todo', 'Lista 3 de Estatística'),
          blk('todo', 'Protótipo do projeto de IHC'),
        ],
      },
      {
        id: uid(), icon: '💼', title: 'Freelas — Clientes', area: 'freelas', updatedAt: Date.now() - 864e5,
        blocks: [
          blk('quote', 'Proposta clara, prazo realista, entrega impecável.'),
          blk('h3', 'Em andamento'),
          blk('bullet', 'Aurora — landing page'),
          blk('bullet', 'Café Vila — identidade visual'),
          blk('h3', 'Próximas datas de campanha'),
          blk('text', 'Planejar posts para as datas de marketing do mês.'),
        ],
      },
    ];

    return {
      version: 1,
      view: 'agenda',
      agendaMode: 'mes',
      mktCats: Object.keys(MKT.CATS),
      events: [
        ev(0, '07:00', '08:00', 'Treino funcional', 'pessoal', 'Academia'),
        ev(0, '10:00', '11:30', 'Planejamento da sprint', 'trabalho', 'Google Meet'),
        ev(0, '14:00', '15:40', 'Aula de Interação Humano-Computador', 'faculdade', 'Bloco B · Sala 204'),
        ev(0, '18:00', '19:30', 'Ajustes na landing page', 'freelas', 'Figma'),
        ev(1, '19:00', '21:00', 'Prova de Estatística', 'faculdade', 'Bloco A'),
        ev(3, '11:00', '12:00', 'Briefing com novo cliente', 'freelas', 'Zoom'),
        ev(3, '15:00', '15:30', '1:1 com a liderança', 'trabalho'),
        ev(5, '20:00', '22:30', 'Cinema com amigos', 'pessoal', 'Shopping'),
        ev(9, '09:00', '10:00', 'Review de campanha', 'trabalho', 'Sala 3'),
      ],
      tasks: [
        tk('Revisar relatório mensal', 'trabalho', d(0), 'alta'),
        tk('Responder e-mails do time', 'trabalho', d(0)),
        tk('Preparar pauta da 1:1', 'trabalho', d(3)),
        tk('Lista de exercícios de Estatística', 'faculdade', d(0), 'alta'),
        tk('Ler capítulo 4 — IHC', 'faculdade', d(2)),
        tk('Formar grupo do projeto final', 'faculdade', d(6)),
        tk('Enviar orçamento — cliente Aurora', 'freelas', d(-1), 'alta'),
        tk('Exportar assets da landing', 'freelas', d(1)),
        tk('Emitir nota fiscal', 'freelas', d(4)),
        tk('Marcar dentista', 'pessoal', d(1)),
        tk('Pagar conta de luz', 'pessoal', d(2), 'alta'),
        tk('Organizar armário', 'pessoal', d(-2), 'normal', true),
      ],
      pages,
      openTabs: [pages[0].id],
      activePage: pages[0].id,
      calendars: [{ id: 'local', name: 'Mhytos', visible: true, count: 0 }],
      notes: '',
    };
  }

  /* ---------- Estado e persistência ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && s.version === 1) return s;
      }
    } catch { /* dados corrompidos: recomeça */ }
    return seed();
  }
  const state = load();
  state.notionPages ||= [];
  const ui = {
    notionLoading: new Set(),
    notionErrors: {},
    notionResults: [],
    areaFilter: null,
    month: firstOfMonth(new Date()),
    weekStart: todayISO(),
    calMonth: firstOfMonth(new Date()),
    dismissed: new Set(),
    doneOpen: new Set(),
  };

  let saveTimer;
  function persist() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch { toast('Não foi possível salvar neste navegador.'); }
  }
  /** Salva localmente; com sync=true também avisa a sincronização (se houver). */
  function save(sync = true) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 250);
    if (sync) window.MhytosSync?.changed();
  }
  window.addEventListener('beforeunload', persist);

  /* ---------- Seletores de dados ---------- */
  const calVisible = (id) => { const c = state.calendars.find((x) => x.id === id); return c ? c.visible : true; };
  const visibleEvents = () => state.events.filter((e) => calVisible(e.calendar) && (!ui.areaFilter || e.area === ui.areaFilter));
  const sortEvents = (a, b) => (toMin(a.start) ?? -1) - (toMin(b.start) ?? -1);
  const byDue = (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (b.priority === 'alta') - (a.priority === 'alta');
  const mktBetween = (from, to) => MKT.between(from, to).filter((m) => state.mktCats.includes(m.cat));
  const groupBy = (list, key) => list.reduce((acc, x) => ((acc[x[key]] ||= []).push(x), acc), {});
  const curPage = () => state.pages.find((p) => p.id === state.activePage);
  const getPage = (id) => state.pages.find((p) => p.id === id);

  /* =========================================================
     RENDER — SIDEBAR
     ========================================================= */
  function renderGreeting() {
    const n = new Date(), h = n.getHours();
    const hi = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    $('#greeting').textContent = `${hi} · ${WEEK_LONG[n.getDay()]}`;
    $('#todayBadge').textContent = `${n.getDate()} ${MONTHS[n.getMonth()].slice(0, 3).toLowerCase()}`;
  }

  function renderMiniCal() {
    const m = ui.calMonth, y = m.getFullYear(), mo = m.getMonth();
    $('#minicalLabel').innerHTML = `${MONTHS[mo]} <span>${y}</span>`;
    const first = new Date(y, mo, 1);
    const dim = new Date(y, mo + 1, 0).getDate();
    const rows = Math.ceil((first.getDay() + dim) / 7);
    const gridStart = addDays(first, -first.getDay());
    const from = toISO(gridStart), to = toISO(addDays(gridStart, rows * 7 - 1));
    const evDays = new Set(visibleEvents().map((e) => e.date));
    const mk = groupBy(mktBetween(from, to), 'date');
    const today = todayISO();
    const isThisMonth = today.slice(0, 7) === `${y}-${pad(mo + 1)}`;
    const selected = state.agendaMode === 'semana' ? ui.weekStart : null;

    let html = WEEK_SHORT.map((w, i) => `<span class="minical__wd ${isThisMonth && i === new Date().getDay() ? 'is-now' : ''}" aria-hidden="true">${w[0]}</span>`).join('');
    for (let i = 0; i < rows * 7; i++) {
      const d = addDays(gridStart, i), iso = toISO(d);
      if (d.getMonth() !== mo) { html += '<span class="minical__day is-out" aria-hidden="true"></span>'; continue; }
      const m0 = mk[iso]?.[0];
      const label = `${d.getDate()} de ${MONTHS[mo].toLowerCase()}${m0 ? ` — ${m0.name}` : ''}${evDays.has(iso) ? ', com eventos' : ''}`;
      html += `<button class="minical__day ${iso === today ? 'is-today' : ''} ${iso === selected ? 'is-selected' : ''} ${m0 ? 'has-mkt' : ''}"
        ${m0 ? `style="--mc:${MKT.CATS[m0.cat].color}"` : ''} data-day="${iso}" aria-label="${esc(label)}" title="${esc(m0 ? m0.name : '')}">
        ${d.getDate()}${evDays.has(iso) ? '<i class="minical__pip"></i>' : ''}</button>`;
    }
    $('#minicalGrid').innerHTML = html;
  }

  function renderNext() {
    const today = todayISO(), nm = nowMin();
    const upcoming = visibleEvents()
      .filter((e) => e.start && !ui.dismissed.has(e.id) && (e.date > today || (e.date === today && toMin(e.end || e.start) > nm)))
      .sort((a, b) => a.date.localeCompare(b.date) || toMin(a.start) - toMin(b.start));
    const e = upcoming[0];
    const box = $('#nextCard');
    if (!e) {
      box.innerHTML = `<div class="next next--empty">
        <div class="next__top"><span class="next__time">Agenda livre</span><span class="next__chip">Sem compromissos</span></div>
        <h3 class="next__title" style="margin-top:14px">Nada marcado por enquanto.</h3>
        <div class="next__actions"><button class="btn btn--dark btn--sm" data-action="new-event">Novo evento</button></div>
        <span class="next__sticker" aria-hidden="true">🌤️</span></div>`;
      return;
    }
    const a = AREA[e.area] || AREAS[0];
    let cd;
    if (e.date === today) {
      const diff = toMin(e.start) - nm;
      cd = diff <= 0 ? 'Agora' : `em ${fmtDuration(diff)}`;
    } else {
      cd = inDays(e.date) === 'amanhã' ? 'Amanhã' : `${WEEK_SHORT[fromISO(e.date).getDay()]} ${fmtShort(e.date)}`;
    }
    box.innerHTML = `<div class="next">
      <div class="next__top"><span class="next__time">${e.start}${e.end ? ` – ${e.end}` : ''}</span><span class="next__chip">${cd}</span></div>
      <p class="next__area">${a.name}${e.location ? ` · ${esc(e.location)}` : ''}</p>
      <h3 class="next__title">${esc(e.title)}</h3>
      <div class="next__actions">
        <button class="btn btn--dark btn--sm" data-edit-event="${e.id}">Detalhes</button>
        <button class="btn btn--ghost btn--sm" data-dismiss="${e.id}">Dispensar</button>
      </div>
      <span class="next__sticker" aria-hidden="true">${a.icon}</span></div>`;
  }

  function renderAreas() {
    $('#areaList').innerHTML = AREAS.map((a) => {
      const open = state.tasks.filter((t) => t.area === a.id && !t.done).length;
      const active = ui.areaFilter === a.id;
      return `<li><button class="area-item ${active ? 'is-active' : ''}" style="--c:${a.color}" data-filter-area="${a.id}" aria-pressed="${active}">
        <span class="area-item__box" aria-hidden="true"></span>${a.name}
        <span class="area-item__count" aria-label="${open} tarefas abertas">${open}</span></button></li>`;
    }).join('');
    $('#clearFilter').hidden = !ui.areaFilter;
  }

  function renderPageList() {
    const active = state.view === 'paginas' ? state.activePage : null;
    $('#pageList').innerHTML = state.pages.length
      ? state.pages.map((p) => `<li><button class="side-item ${p.id === active ? 'is-active' : ''}" data-open-page="${p.id}">
          <span class="side-item__icon" aria-hidden="true">${p.icon}</span><span class="side-item__label">${esc(p.title || 'Sem título')}</span></button></li>`).join('')
      : '<li class="side-empty">Nenhuma página ainda</li>';
    renderNotionList();
  }

  function renderCals() {
    $('#calList').innerHTML = state.calendars.map((c) => `<li class="side-cal">
      <label class="side-cal__label"><input type="checkbox" class="check check--sm" data-cal-toggle="${c.id}" ${c.visible ? 'checked' : ''}><span>${esc(c.name)}</span></label>
      <span class="side-item__meta">${c.id === 'local' ? 'Local' : `${c.count} ev.`}</span>
      ${c.id !== 'local' ? `<button class="icon-btn icon-btn--xs" data-cal-remove="${c.id}" aria-label="Remover agenda ${esc(c.name)}">${svg(ICON.x, 12)}</button>` : ''}
    </li>`).join('');
  }

  function renderSidebar() { renderGreeting(); renderMiniCal(); renderNext(); renderAreas(); renderPageList(); renderCals(); }

  /* =========================================================
     RENDER — AGENDA
     ========================================================= */
  function renderLegend() {
    $('#legend').innerHTML = '<span class="legend__label">Datas de marketing</span>' +
      Object.entries(MKT.CATS).map(([id, c]) => {
        const on = state.mktCats.includes(id);
        return `<button class="legend__chip" style="--mc:${c.color}" data-mkt-cat="${id}" aria-pressed="${on}"><i aria-hidden="true"></i>${c.name}</button>`;
      }).join('') +
      '<span class="legend__note">Datas comemorativas podem variar — confira antes de campanhas.</span>';
  }

  function renderAgenda() {
    $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === state.agendaMode)));
    $('#prevBtn').setAttribute('aria-label', state.agendaMode === 'mes' ? 'Mês anterior' : 'Semana anterior');
    $('#nextBtn').setAttribute('aria-label', state.agendaMode === 'mes' ? 'Próximo mês' : 'Próxima semana');
    renderLegend();
    if (state.agendaMode === 'mes') renderMonth(); else renderWeek();
  }

  function renderMonth() {
    const m = ui.month, y = m.getFullYear(), mo = m.getMonth();
    $('#agendaTitle').innerHTML = `${MONTHS[mo]} <span>${y}</span>`;
    const first = new Date(y, mo, 1);
    const dim = new Date(y, mo + 1, 0).getDate();
    const rows = Math.ceil((first.getDay() + dim) / 7);
    const gridStart = addDays(first, -first.getDay());
    const from = toISO(gridStart), to = toISO(addDays(gridStart, rows * 7 - 1));
    const evs = groupBy(visibleEvents(), 'date');
    const mk = groupBy(mktBetween(from, to), 'date');
    const today = todayISO();
    const nowWd = today.slice(0, 7) === `${y}-${pad(mo + 1)}` ? new Date().getDay() : -1;

    let html = WEEK_SHORT.map((w, i) => `<div class="month__wd ${i === nowWd ? 'is-now' : ''}" aria-hidden="true">${w}</div>`).join('');
    for (let i = 0; i < rows * 7; i++) {
      const d = addDays(gridStart, i), iso = toISO(d);
      const list = (evs[iso] || []).sort(sortEvents);
      const marks = mk[iso] || [];
      const main = marks[0];
      const cls = ['cell', d.getMonth() !== mo && 'is-out', iso === today && 'is-today', iso < today && 'is-past', main && 'has-mkt'].filter(Boolean).join(' ');
      const aria = `${WEEK_LONG[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}`
        + (marks.length ? ` — ${marks.map((x) => x.name).join(', ')}` : '')
        + (list.length ? ` — ${list.length} evento${list.length > 1 ? 's' : ''}` : '');
      html += `<div class="${cls}" ${main ? `style="--mc:${MKT.CATS[main.cat].color}"` : ''} ${marks.length ? `title="${esc(marks.map((x) => x.name).join(' • '))}"` : ''}>
        <button class="cell__hit" data-open-day="${iso}" aria-label="${esc(aria)}. Abrir dia"></button>
        <span class="cell__num" aria-hidden="true">${pad(d.getDate())}</span>
        ${iso === today ? '<span class="cell__today" aria-hidden="true">Hoje</span>' : ''}
        ${main ? `<span class="cell__sticker" aria-hidden="true">${main.icon}</span>` : ''}
        ${list.length ? `<div class="cell__events">${list.slice(0, 2).map(chipEvent).join('')}${list.length > 2 ? `<span class="cell__more">+${list.length - 2} mais</span>` : ''}</div>` : ''}
        ${main ? `<span class="cell__label" aria-hidden="true">${esc(main.name)}${marks.length > 1 ? `<em>+${marks.length - 1}</em>` : ''}</span>` : ''}
        <button class="cell__add" data-action="new-event" data-date="${iso}" aria-label="Novo evento em ${d.getDate()}/${d.getMonth() + 1}">${svg(ICON.plus, 14, 2.6)}</button>
      </div>`;
    }
    $('#agendaBody').innerHTML = `<div class="month" role="grid" aria-label="${MONTHS[mo]} de ${y}">${html}</div>`;
  }

  function chipEvent(e) {
    const a = AREA[e.area] || AREAS[0];
    return `<button class="chip-ev" style="--c:${a.color}" data-edit-event="${e.id}" title="${esc(`${e.start || 'Dia todo'} · ${e.title}`)}">
      ${e.start ? `<b>${e.start}</b>` : ''}<span>${esc(e.title)}</span></button>`;
  }

  function renderWeek() {
    const start = fromISO(ui.weekStart), end = addDays(start, 6);
    $('#agendaTitle').innerHTML = start.getMonth() === end.getMonth()
      ? `${MONTHS[start.getMonth()]} <span>${start.getFullYear()}</span>`
      : `${MONTHS[start.getMonth()].slice(0, 3)}–${MONTHS[end.getMonth()].slice(0, 3)} <span>${end.getFullYear()}</span>`;
    const evs = groupBy(visibleEvents(), 'date');
    const mk = groupBy(mktBetween(ui.weekStart, toISO(end)), 'date');
    const today = todayISO(), nm = nowMin();

    let html = '';
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, i), iso = toISO(d);
      const list = (evs[iso] || []).sort(sortEvents);
      const isToday = iso === today;
      let cards = (mk[iso] || []).map((m) => `<div class="mkt-banner" style="--mc:${MKT.CATS[m.cat].color}">
        <small>${MKT.CATS[m.cat].name.replace(/s$/, '')}</small><b>${esc(m.name)}</b><span aria-hidden="true">${m.icon}</span></div>`).join('');

      if (!list.length) {
        cards += `<div class="ev-empty">${svg(ICON.cal, 18, 1.8)}<span>Nada agendado ainda</span></div>`;
      } else {
        let placed = !isToday;
        list.forEach((e) => {
          if (!placed && e.start && toMin(e.start) >= nm) { cards += nowLine(toMin(e.start) - nm); placed = true; }
          cards += eventCard(e, isToday && e.end && toMin(e.end) <= nm);
        });
        if (!placed) cards += nowLine(null);
      }
      html += `<article class="day ${isToday ? 'is-today' : ''} ${iso < today ? 'is-past' : ''}" aria-label="${WEEK_LONG[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}">
        <div class="day__num"><span class="day__big" aria-hidden="true">${pad(d.getDate())}</span>
          <span class="day__wk">${WEEK_SHORT[d.getDay()]}${isToday ? '<em>Hoje</em>' : ''}</span></div>
        <div class="day__events">${cards}
          <button class="add-btn" data-action="new-event" data-date="${iso}" aria-label="Novo evento em ${d.getDate()}/${d.getMonth() + 1}">${svg(ICON.plus, 16, 2.4)}</button>
        </div></article>`;
    }
    $('#agendaBody').innerHTML = `<div class="days">${html}</div>`;
  }

  function nowLine(diff) {
    const label = diff == null ? 'Agenda do dia concluída' : `Próximo compromisso <b>em ${fmtDuration(diff)}</b>`;
    return `<div class="now" role="note"><span class="now__line"></span><span class="now__label">${label}</span></div>`;
  }

  function eventCard(e, done) {
    const a = AREA[e.area] || AREAS[0];
    const dur = e.start && e.end ? Math.max(15, toMin(e.end) - toMin(e.start)) : 60;
    const compact = e.start && dur <= 30;
    const h = compact ? 0 : Math.round(Math.min(150, Math.max(70, 40 + dur * 0.5)));
    const cal = state.calendars.find((c) => c.id === e.calendar);
    const meta = [e.location, cal && cal.id !== 'local' ? cal.name : ''].filter(Boolean).join(' · ');
    return `<button class="ev ${compact ? 'ev--compact' : ''} ${done ? 'is-done' : ''}" style="--c:${a.color};${h ? `min-height:${h}px` : ''}" data-edit-event="${e.id}">
      <span class="ev__time">${e.start ? `<b>${e.start}</b>${e.end ? `<small>–${e.end}</small>` : ''}` : '<b class="ev__allday">Dia todo</b>'}</span>
      <span class="ev__bar" aria-hidden="true"></span>
      <span class="ev__body">
        ${compact ? '' : `<span class="ev__area">${a.name}</span>`}
        <span class="ev__title">${esc(e.title)}</span>
        ${!compact && meta ? `<span class="ev__meta">${esc(meta)}</span>` : ''}
      </span></button>`;
  }

  /* =========================================================
     RENDER — TAREFAS
     ========================================================= */
  function dueInfo(iso) {
    if (!iso) return null;
    const n = daysBetween(todayISO(), iso);
    if (n < 0) return { label: n === -1 ? 'Atrasada · ontem' : `Atrasada · ${fmtShort(iso)}`, tone: 'late' };
    if (n === 0) return { label: 'Hoje', tone: 'today' };
    if (n === 1) return { label: 'Amanhã', tone: 'soon' };
    if (n < 7) return { label: WEEK_LONG[fromISO(iso).getDay()], tone: 'soon' };
    return { label: fmtShort(iso), tone: 'later' };
  }

  function taskItem(t) {
    const d = dueInfo(t.due);
    const meta = (d && !t.done ? `<span class="due due--${d.tone}">${d.label}</span>` : '') + (t.priority === 'alta' && !t.done ? '<span class="prio">Prioridade alta</span>' : '');
    return `<li class="task ${t.done ? 'is-done' : ''}">
      <input type="checkbox" class="check" data-toggle-task="${t.id}" ${t.done ? 'checked' : ''} aria-label="${t.done ? 'Reabrir' : 'Concluir'}: ${esc(t.title)}">
      <button class="task__body" data-edit-task="${t.id}"><span class="task__title">${esc(t.title)}</span>${meta ? `<span class="task__meta">${meta}</span>` : ''}</button>
      <button class="icon-btn icon-btn--xs task__del" data-del-task="${t.id}" aria-label="Excluir ${esc(t.title)}">${svg(ICON.x, 13)}</button>
    </li>`;
  }

  function renderTasks() {
    const chips = [{ id: null, name: 'Todas' }, ...AREAS];
    $('#taskChips').innerHTML = chips.map((c) => {
      const on = ui.areaFilter === c.id;
      return `<button class="chip ${on ? 'is-active' : ''}" data-chip="${c.id ?? ''}" aria-pressed="${on}">${c.color ? `<i class="dot" style="background:${c.color}"></i>` : ''}${c.name}</button>`;
    }).join('');

    const areas = ui.areaFilter ? [AREA[ui.areaFilter]] : AREAS;
    $('#tasksCount').textContent = state.tasks.filter((t) => !t.done && (!ui.areaFilter || t.area === ui.areaFilter)).length;
    const board = $('#board');
    board.style.setProperty('--cols', areas.length);
    board.innerHTML = areas.map((a) => {
      const list = state.tasks.filter((t) => t.area === a.id);
      const open = list.filter((t) => !t.done).sort(byDue);
      const done = list.filter((t) => t.done).sort((x, y) => (y.doneAt || 0) - (x.doneAt || 0));
      return `<section class="col" style="--c:${a.color}" aria-label="${a.name}">
        <header class="col__head"><i class="dot"></i><h3>${a.name}</h3><span class="col__count">${open.length}</span>
          <button class="icon-btn icon-btn--xs" data-action="new-task" data-area="${a.id}" aria-label="Nova tarefa em ${a.name}">${svg(ICON.plus, 14, 2.4)}</button></header>
        <ul class="task-list">${open.map(taskItem).join('') || '<li class="col__empty">Nenhuma tarefa aberta 🎉</li>'}</ul>
        ${done.length ? `<details class="col__done" data-done-area="${a.id}" ${ui.doneOpen.has(a.id) ? 'open' : ''}>
          <summary>Concluídas (${done.length})</summary><ul class="task-list">${done.map(taskItem).join('')}</ul></details>` : ''}
      </section>`;
    }).join('');
  }

  /* =========================================================
     RENDER — PANORAMA
     ========================================================= */
  function renderPanel() {
    const now = new Date(), today = todayISO();
    $('#panelSub').textContent = `Semana ${isoWeek(now)}`;
    const open = state.tasks.filter((t) => !t.done);
    const doneToday = state.tasks.filter((t) => t.done && t.doneAt && toISO(new Date(t.doneAt)) === today).length;
    $('#panelStat').innerHTML = `<b>${open.length}</b> abertas<br><b>${doneToday}</b> feitas hoje`;

    const counts = AREAS.map((a) => ({ a, n: open.filter((t) => t.area === a.id).length }));
    const max = Math.max(1, ...counts.map((c) => c.n));
    const viz = $('#panelViz');
    viz.setAttribute('role', 'group');
    viz.setAttribute('aria-label', `Tarefas abertas por área: ${counts.map((c) => `${c.a.name} ${c.n}`).join(', ')}`);
    viz.innerHTML = `<p class="viz__cap">Tarefas abertas por área</p>
      <div class="viz__bars ${ui.areaFilter ? 'has-filter' : ''}">${counts.map((c) => `
        <div class="viz__col">
          <button class="viz__pill ${ui.areaFilter === c.a.id ? 'is-active' : ''}" style="--k:${(c.n / max).toFixed(3)}" data-filter-area="${c.a.id}"
            aria-label="Filtrar por ${c.a.name} (${c.n} abertas)">${c.n}</button>
          <span class="viz__label"><i class="dot" style="background:${c.a.color}"></i>${c.a.name}</span>
        </div>`).join('')}</div>`;

    // Datas de marketing — próximos 60 dias
    const upcoming = mktBetween(today, toISO(addDays(now, 60))).slice(0, 8);
    $('#panelMkt').innerHTML = upcoming.length
      ? upcoming.map((m) => `<li class="mkt-item"><span class="mkt-item__icon" style="--mc:${MKT.CATS[m.cat].color}" aria-hidden="true">${m.icon}</span>
          <span class="mkt-item__txt"><b title="${esc(m.name)}">${esc(m.name)}</b><small>${fmtShort(m.date)} · ${inDays(m.date)}</small></span></li>`).join('')
      : '<li class="mini-empty">Nenhuma data nos próximos 60 dias.</li>';

    // Tarefas
    const top = open.slice().sort(byDue).slice(0, 5);
    $('#panelTasks').innerHTML = top.length
      ? top.map((t) => `<li><i class="dot" style="background:${AREA[t.area].color}"></i>
          <button data-edit-task="${t.id}" title="${esc(t.title)}">${esc(t.title)}</button>
          <input type="checkbox" class="check check--sm" data-toggle-task="${t.id}" aria-label="Concluir ${esc(t.title)}"></li>`).join('')
      : '<li class="mini-empty">Tudo em dia ✓</li>';

    renderPanelDocs();
    const notes = $('#quickNotes');
    if (document.activeElement !== notes) notes.value = state.notes || '';
  }

  function renderPanelDocs() {
    const pages = [...state.pages].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);
    const el = $('#panelDocs');
    if (!pages.length) {
      el.innerHTML = '<button class="btn btn--sm" data-action="new-page">Criar página</button>';
      return;
    }
    const tf = ['translateY(0) rotate(0)', 'translateX(-20px) rotate(-10deg)', 'translateX(20px) rotate(9deg)'];
    el.innerHTML = `<div class="doc-stack__cards">${pages.map((p, i) => ({ p, i })).reverse().map(({ p, i }) =>
      `<button class="doc-card" style="transform:${tf[i]}" data-open-page="${p.id}" ${i ? 'tabindex="-1" aria-hidden="true"' : `aria-label="Abrir ${esc(p.title || 'Sem título')}"`}>${p.icon}</button>`).join('')}</div>
      <p class="doc-stack__title">${esc(pages[0].title || 'Sem título')}</p>
      <p class="doc-stack__meta">Editada ${relTime(pages[0].updatedAt)}</p>`;
  }

  /* =========================================================
     RENDER — PÁGINAS
     ========================================================= */
  function renderTabs() {
    state.openTabs = state.openTabs.filter((id) => (isNotionTab(id) ? notionMeta(id.slice(7)) : getPage(id)));
    $('#pageTabs').innerHTML = state.openTabs.map((id) => {
      const notion = isNotionTab(id);
      const p = notion ? notionMeta(id.slice(7)) : getPage(id);
      const on = id === state.activePage, t = esc(p.title || 'Sem título');
      const icon = notion ? iconHTML(p.icon, 'nicon--sm') : p.icon;
      return `<div class="tab ${on ? 'is-active' : ''} ${notion ? 'tab--notion' : ''}">
        <button class="tab__btn" role="tab" aria-selected="${on}" data-open-page="${esc(id)}"><span aria-hidden="true">${icon}</span><span class="tab__title">${t}</span>${notion ? '<span class="notion-mark" aria-label="do Notion">N</span>' : ''}</button>
        <button class="tab__close" data-close-tab="${id}" aria-label="Fechar aba ${t}">${svg(ICON.x, 12)}</button></div>`;
    }).join('') + `<button class="tab-add" data-action="new-page" aria-label="Nova página" title="Nova página (P)">${svg(ICON.plus, 16, 2.2)}</button>`;
  }

  function renderPageBody() {
    if (isNotionTab(state.activePage)) { renderNotionBody(state.activePage.slice(7)); return; }
    const p = curPage();
    const wrap = $('#pageWrap');
    if (!p) {
      wrap.innerHTML = `<div class="pages-empty"><h3>Nenhuma página aberta</h3><p>Abra uma página existente ou crie uma nova.</p>
        <ul>${state.pages.map((x) => `<li><button class="side-item" data-open-page="${x.id}"><span class="side-item__icon">${x.icon}</span><span class="side-item__label">${esc(x.title || 'Sem título')}</span></button></li>`).join('')}</ul>
        <button class="btn btn--dark" data-action="new-page">${svg(ICON.plus, 16, 2.2)} Nova página</button></div>`;
      return;
    }
    const area = p.area ? AREA[p.area] : null;
    wrap.innerHTML = `<article class="page">
      <button class="page__icon" id="pageIcon" aria-label="Trocar ícone da página" aria-haspopup="dialog">${p.icon}</button>
      <h1 class="page__title" id="pageTitle" contenteditable="${CE}" spellcheck="true" role="textbox" aria-label="Título da página" data-placeholder="Sem título">${esc(p.title)}</h1>
      <div class="page__meta">
        <label class="pill-select"><span class="dot" id="pageAreaDot" style="background:${area ? area.color : 'var(--muted-2)'}"></span>
          <select id="pageArea" aria-label="Área da página"><option value="">Sem área</option>
          ${AREAS.map((a) => `<option value="${a.id}" ${p.area === a.id ? 'selected' : ''}>${a.name}</option>`).join('')}</select></label>
        <span id="pageEdited">Editada ${relTime(p.updatedAt)}</span>
        <button class="link-btn link-btn--danger" id="pageDelete">Excluir página</button>
      </div>
      <div class="editor" id="editor" aria-label="Conteúdo da página"></div>
      <div class="editor__tail" aria-hidden="true"></div>
    </article>`;
    const ed = $('#editor');
    p.blocks.forEach((b) => ed.appendChild(blockEl(b)));
    renumber();
  }

  function renderPagesView() { renderTabs(); renderPageBody(); renderPageList(); }

  /* ---------- Editor de blocos ---------- */
  function blockEl(b) {
    const row = document.createElement('div');
    row.className = `blk blk--${b.type}${b.checked ? ' is-checked' : ''}`;
    row.dataset.id = b.id;
    if (b.type === 'divider') {
      row.tabIndex = 0;
      row.setAttribute('role', 'separator');
      row.innerHTML = '<hr>';
      return row;
    }
    if (b.type === 'todo') {
      const c = document.createElement('input');
      c.type = 'checkbox'; c.className = 'check'; c.checked = !!b.checked;
      c.dataset.blockCheck = ''; c.setAttribute('aria-label', 'Marcar item como feito');
      row.append(c);
    }
    if (b.type === 'callout') {
      const s = document.createElement('span');
      s.className = 'blk__emoji'; s.textContent = '💡'; s.setAttribute('aria-hidden', 'true');
      row.append(s);
    }
    const t = document.createElement('div');
    t.className = 'blk__text';
    t.contentEditable = CE;
    t.spellcheck = true;
    t.dataset.placeholder = PLACEHOLDER[b.type] || '';
    t.textContent = b.text || '';
    row.append(t);
    return row;
  }

  const editor = () => $('#editor');
  const rowById = (id) => editor()?.querySelector(`.blk[data-id="${id}"]`);
  const blockIdx = (id) => curPage().blocks.findIndex((b) => b.id === id);
  const readText = (el) => el.textContent.replace(/ /g, ' ');

  function renumber() {
    let n = 0;
    $$('#editor .blk').forEach((r) => {
      if (r.classList.contains('blk--numbered')) { n += 1; r.dataset.n = `${n}.`; } else n = 0;
    });
  }
  function replaceRow(b) {
    const old = rowById(b.id), el = blockEl(b);
    old.replaceWith(el);
    renumber();
    return el;
  }
  function caretOffset(el) {
    const sel = getSelection();
    if (!sel.rangeCount) return 0;
    const r = sel.getRangeAt(0);
    if (!el.contains(r.endContainer)) return 0;
    const pre = r.cloneRange();
    pre.selectNodeContents(el);
    pre.setEnd(r.endContainer, r.endOffset);
    return pre.toString().length;
  }
  function placeCaret(el, offset) {
    el.focus();
    const sel = getSelection(), r = document.createRange();
    const node = el.firstChild;
    if (node && node.nodeType === 3) {
      const o = offset === 'end' ? node.length : Math.min(offset, node.length);
      r.setStart(node, o);
    } else {
      r.selectNodeContents(el);
      r.collapse(offset !== 'end');
    }
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
  }
  function focusBlock(id, offset = 0) {
    const row = rowById(id);
    if (!row) return;
    const t = row.querySelector('.blk__text');
    if (t) placeCaret(t, offset); else row.focus();
  }
  function touch() {
    const p = curPage();
    if (!p) return;
    p.updatedAt = Date.now();
    const ed = $('#pageEdited');
    if (ed) ed.textContent = 'Editada agora';
    save();
  }
  function blockFromLine(line) {
    for (const [pre, type] of MD_SHORTCUTS) if (line.startsWith(pre)) return blk(type, line.slice(pre.length));
    if (line.trim() === '---') return blk('divider');
    return blk('text', line);
  }

  function onBlockInput(el) {
    const row = el.closest('.blk');
    const p = curPage(), i = blockIdx(row.dataset.id), b = p.blocks[i];
    if (el.textContent === '' && el.innerHTML !== '') el.innerHTML = '';
    const txt = readText(el);
    b.text = txt;

    if (b.type === 'text') {
      if (txt === '---') {
        b.type = 'divider'; b.text = '';
        const nb = blk('text');
        p.blocks.splice(i + 1, 0, nb);
        replaceRow(b).after(blockEl(nb));
        focusBlock(nb.id);
        closeSlash(); touch();
        return;
      }
      for (const [pre, type] of MD_SHORTCUTS) {
        if (txt.startsWith(pre)) {
          const off = Math.max(0, caretOffset(el) - pre.length);
          b.type = type; b.text = txt.slice(pre.length);
          replaceRow(b);
          focusBlock(b.id, off);
          closeSlash(); touch();
          return;
        }
      }
      if (txt.startsWith('/')) openSlash(row, txt.slice(1)); else closeSlash();
    }
    touch();
  }

  function onEditorKeydown(e) {
    const el = e.target;

    if (el.id === 'pageTitle') {
      if (e.key === 'Enter') {
        e.preventDefault();
        const p = curPage(), first = p.blocks[0];
        if (first && first.type !== 'divider') focusBlock(first.id);
        else {
          const nb = blk('text');
          p.blocks.unshift(nb);
          editor().prepend(blockEl(nb));
          focusBlock(nb.id); touch();
        }
      }
      return;
    }

    if (el.classList?.contains('blk--divider')) {
      const p = curPage(), i = blockIdx(el.dataset.id);
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        p.blocks.splice(i, 1); el.remove(); renumber(); touch();
        const prev = p.blocks[i - 1] || p.blocks[0];
        if (prev) focusBlock(prev.id, 'end');
      } else if (e.key === 'ArrowUp' && p.blocks[i - 1]) { e.preventDefault(); focusBlock(p.blocks[i - 1].id, 'end'); }
      else if (e.key === 'ArrowDown' && p.blocks[i + 1]) { e.preventDefault(); focusBlock(p.blocks[i + 1].id, 0); }
      return;
    }

    if (!el.classList?.contains('blk__text') || e.isComposing) return;

    if (slash.open) {
      if (e.key === 'ArrowDown') { e.preventDefault(); slash.idx = (slash.idx + 1) % slash.items.length; drawSlash(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); slash.idx = (slash.idx - 1 + slash.items.length) % slash.items.length; drawSlash(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); applySlash(slash.idx); return; }
      if (e.key === 'Escape') { e.preventDefault(); closeSlash(); return; }
    }

    const row = el.closest('.blk'), p = curPage(), i = blockIdx(row.dataset.id), b = p.blocks[i];

    if (e.key === 'Enter') {
      e.preventDefault();
      const txt = readText(el);
      if (LIST_TYPES.includes(b.type) && txt === '') {   // Enter em item vazio sai da lista
        b.type = 'text';
        replaceRow(b); focusBlock(b.id); touch();
        return;
      }
      const off = caretOffset(el);
      b.text = txt.slice(0, off);
      el.textContent = b.text;
      const nb = blk(LIST_TYPES.includes(b.type) ? b.type : 'text', txt.slice(off));
      p.blocks.splice(i + 1, 0, nb);
      row.after(blockEl(nb));
      renumber();
      focusBlock(nb.id, 0);
      touch();
      return;
    }

    if (e.key === 'Backspace' && getSelection().isCollapsed && caretOffset(el) === 0) {
      if (b.type !== 'text') {
        e.preventDefault();
        b.type = 'text';
        replaceRow(b); focusBlock(b.id, 0); touch();
        return;
      }
      if (i > 0) {
        e.preventDefault();
        const prev = p.blocks[i - 1];
        if (prev.type === 'divider') {
          p.blocks.splice(i - 1, 1); rowById(prev.id).remove(); renumber(); touch();
          return;
        }
        const joinAt = (prev.text || '').length;
        prev.text = (prev.text || '') + b.text;
        p.blocks.splice(i, 1);
        row.remove();
        const prevText = rowById(prev.id).querySelector('.blk__text');
        prevText.textContent = prev.text;
        renumber();
        placeCaret(prevText, joinAt);
        touch();
      }
      return;
    }

    if (e.key === 'ArrowUp' && caretOffset(el) === 0 && i > 0) { e.preventDefault(); focusBlock(p.blocks[i - 1].id, 'end'); }
    if (e.key === 'ArrowDown' && caretOffset(el) === readText(el).length && i < p.blocks.length - 1) { e.preventDefault(); focusBlock(p.blocks[i + 1].id, 0); }
  }

  function onEditorPaste(e) {
    const el = e.target.closest?.('.blk__text, #pageTitle');
    if (!el) return;
    e.preventDefault();
    const text = (e.clipboardData?.getData('text/plain') || '').replace(/\r/g, '');
    if (el.id === 'pageTitle' || !text.includes('\n')) {
      document.execCommand('insertText', false, text.replace(/\n+/g, ' '));
      return;
    }
    const lines = text.split('\n');
    document.execCommand('insertText', false, lines.shift());
    const p = curPage();
    let row = el.closest('.blk'), i = blockIdx(row.dataset.id), last = null;
    lines.forEach((line) => {
      const nb = blockFromLine(line);
      p.blocks.splice(++i, 0, nb);
      const r = blockEl(nb);
      row.after(r); row = r; last = nb;
    });
    renumber();
    if (last) focusBlock(last.id, 'end');
    touch();
  }

  /* ---------- Menu "/" ---------- */
  const slash = { open: false, row: null, items: [], idx: 0 };
  function openSlash(row, query) {
    const q = norm(query);
    const items = BLOCKS.filter((x) => !q || norm(x.label).includes(q) || x.type.includes(q));
    if (!items.length) { closeSlash(); return; }
    if (!slash.open || slash.row !== row) slash.idx = 0;
    slash.open = true; slash.row = row; slash.items = items;
    slash.idx = Math.min(slash.idx, items.length - 1);
    drawSlash();
  }
  function drawSlash() {
    const menu = $('#slashMenu');
    menu.innerHTML = '<p class="slash__cap">Blocos</p>' + slash.items.map((x, k) =>
      `<button type="button" class="slash__item ${k === slash.idx ? 'is-active' : ''}" role="option" aria-selected="${k === slash.idx}" data-slash="${k}">
        <span class="slash__icon" aria-hidden="true">${x.icon}</span><span><b>${x.label}</b><small>${x.hint}</small></span></button>`).join('');
    menu.hidden = false;
    const r = slash.row.getBoundingClientRect();
    let top = r.bottom + 6;
    if (top + menu.offsetHeight > innerHeight - 12) top = r.top - menu.offsetHeight - 6;
    menu.style.top = `${Math.max(12, top)}px`;
    menu.style.left = `${Math.min(r.left, innerWidth - menu.offsetWidth - 12)}px`;
    menu.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
  }
  function closeSlash() {
    if (!slash.open) return;
    slash.open = false; slash.idx = 0;
    $('#slashMenu').hidden = true;
  }
  function applySlash(k) {
    const item = slash.items[k], row = slash.row;
    closeSlash();
    if (!item || !row.isConnected) return;
    const p = curPage(), i = blockIdx(row.dataset.id), b = p.blocks[i];
    b.text = '';
    if (item.type === 'divider') {
      b.type = 'divider';
      const nb = blk('text');
      p.blocks.splice(i + 1, 0, nb);
      replaceRow(b).after(blockEl(nb));
      focusBlock(nb.id);
    } else {
      b.type = item.type;
      replaceRow(b);
      focusBlock(b.id);
    }
    touch();
  }

  /* =========================================================
     NOTION — páginas lidas pela função segura do Supabase
     ========================================================= */
  const NOTION_CACHE_KEY = 'mhytos:notion-cache';
  const NOTION_FRESH_MS = 10 * 60 * 1000;
  const notionCache = (() => { try { return JSON.parse(localStorage.getItem(NOTION_CACHE_KEY) || '{}'); } catch { return {}; } })();
  const isNotionTab = (id) => typeof id === 'string' && id.startsWith('notion:');
  const notionMeta = (nid) => state.notionPages.find((p) => p.id === nid) || notionCache[nid]?.page || null;

  function saveNotionCache() {
    Object.keys(notionCache)
      .sort((a, b) => notionCache[b].fetchedAt - notionCache[a].fetchedAt)
      .slice(15)
      .forEach((id) => delete notionCache[id]);
    try { localStorage.setItem(NOTION_CACHE_KEY, JSON.stringify(notionCache)); } catch { /* sem espaço */ }
  }
  function safeUrl(u) {
    if (typeof u !== 'string') return null;
    if (/^https?:\/\//i.test(u)) return u;
    if (/^\/[a-z0-9-]/i.test(u)) return `https://www.notion.so${u}`;
    return null;
  }
  function iconHTML(icon, cls = '') {
    if (icon?.emoji) return esc(icon.emoji);
    const url = safeUrl(icon?.url);
    if (url) return `<img class="nicon ${cls}" src="${esc(url)}" alt="" loading="lazy">`;
    return '📄';
  }
  function notionErrorText(e) {
    const map = {
      not_configured: 'A sincronização (Supabase) ainda não foi configurada.',
      not_logged: 'Entre na sua conta do Mhytos para ver o Notion.',
      function_missing: 'A função “notion” ainda não foi publicada no Supabase.',
      notion_not_configured: 'Falta guardar o token do Notion no Supabase (secret NOTION_TOKEN).',
      unauthorized: 'O token do Notion é inválido. Gere outro na integração e atualize o secret.',
      object_not_found: 'O Notion não encontrou esta página. Compartilhe-a com a integração: no Notion, ••• → Conexões → Mhytos.',
      restricted_resource: 'A integração não tem permissão para esta página. No Notion: ••• → Conexões → Mhytos.',
      rate_limited: 'O Notion pediu uma pausa. Tente de novo em alguns segundos.',
      forbidden: 'Esta conta não tem acesso ao Notion deste projeto.',
      network: 'Sem conexão com a internet.',
    };
    return map[e?.code] || e?.message || 'Não foi possível falar com o Notion.';
  }

  /** Guarda a página na lista do Notion da barra lateral (sincronizada). */
  function rememberNotion(meta, bump = true) {
    if (!meta?.id) return;
    const item = { id: meta.id, title: meta.title || 'Sem título', icon: meta.icon || null, url: meta.url || null };
    const i = state.notionPages.findIndex((p) => p.id === meta.id);
    if (i >= 0) {
      const changedMeta = JSON.stringify(state.notionPages[i]) !== JSON.stringify(item);
      if (!bump && !changedMeta) return;
      state.notionPages.splice(i, 1);
      state.notionPages.splice(bump ? 0 : i, 0, item);
    } else {
      state.notionPages.unshift(item);
    }
    state.notionPages = state.notionPages.slice(0, 12);
    save();
  }
  function forgetNotion(nid) {
    state.notionPages = state.notionPages.filter((p) => p.id !== nid);
    if (state.openTabs.includes(`notion:${nid}`)) closeTab(`notion:${nid}`);
    save();
    renderNotionList();
  }

  function openNotion(meta, bump = true) {
    if (!meta?.id) return;
    rememberNotion(meta, bump);
    const tid = `notion:${meta.id}`;
    if (!state.openTabs.includes(tid)) state.openTabs.push(tid);
    state.activePage = tid;
    save(false);
    if (state.view !== 'paginas') setView('paginas'); else renderPagesView();
    loadNotion(meta.id);
  }

  async function loadNotion(nid, force = false) {
    const c = notionCache[nid];
    if (!force && c && Date.now() - c.fetchedAt < NOTION_FRESH_MS) return;
    if (ui.notionLoading.has(nid)) return;
    ui.notionLoading.add(nid);
    delete ui.notionErrors[nid];
    refreshNotionView(nid);
    try {
      const data = await window.MhytosSync.invoke('notion', { action: 'page', id: nid });
      notionCache[nid] = { fetchedAt: Date.now(), page: data.page, blocks: data.blocks || [], truncated: !!data.truncated };
      saveNotionCache();
      rememberNotion(data.page, false);
    } catch (e) {
      ui.notionErrors[nid] = notionErrorText(e);
    } finally {
      ui.notionLoading.delete(nid);
      refreshNotionView(nid);
      renderNotionList();
    }
  }
  function refreshNotionView(nid) {
    if (state.view === 'paginas' && state.activePage === `notion:${nid}`) { renderTabs(); renderPageBody(); }
  }

  /* ---------- Renderização dos blocos do Notion (somente leitura) ---------- */
  function rt(list = []) {
    return list.map((r) => {
      let h = esc(r.text);
      if (r.c) h = `<code>${h}</code>`;
      if (r.b) h = `<b>${h}</b>`;
      if (r.i) h = `<i>${h}</i>`;
      if (r.s) h = `<s>${h}</s>`;
      if (r.u) h = `<u>${h}</u>`;
      const href = safeUrl(r.href);
      if (href) h = `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${h}</a>`;
      return h;
    }).join('');
  }
  const plainRt = (list = []) => list.map((r) => r.text).join('');

  function nBlocks(list = []) {
    let n = 0;
    return list.map((b) => {
      n = b.type === 'numbered_list_item' ? n + 1 : 0;
      return nBlock(b, n);
    }).join('');
  }
  function nBlock(b, n) {
    const t = rt(b.rich);
    const kids = b.children?.length && !['table', 'column_list'].includes(b.type) ? `<div class="blk__children">${nBlocks(b.children)}</div>` : '';
    const row = (type, inner, extra = '') => `<div class="blk blk--${type}" ${extra}>${inner}</div>${kids}`;
    const text = (fallback = '') => `<div class="blk__text">${t || fallback}</div>`;
    const url = safeUrl(b.url);
    switch (b.type) {
      case 'paragraph': return row('text', text('&nbsp;'));
      case 'heading_1': return row('h1', text());
      case 'heading_2': return row('h2', text());
      case 'heading_3': return row('h3', text());
      case 'bulleted_list_item': return row('bullet', text());
      case 'numbered_list_item': return row('numbered', text(), `data-n="${n}."`);
      case 'to_do': return `<div class="blk blk--todo ${b.checked ? 'is-checked' : ''}"><input type="checkbox" class="check" disabled ${b.checked ? 'checked' : ''} aria-label="${b.checked ? 'Feito' : 'Pendente'}">${text()}</div>${kids}`;
      case 'toggle': return `<details class="ntoggle"><summary>${t || 'Sem título'}</summary>${kids}</details>`;
      case 'quote': return row('quote', text());
      case 'callout': return `<div class="blk blk--callout"><span class="blk__emoji" aria-hidden="true">${b.icon ? iconHTML(b.icon, 'nicon--sm') : '💡'}</span><div class="blk__text">${t}${kids}</div></div>`;
      case 'divider': return '<div class="blk blk--divider" role="separator"><hr></div>';
      case 'code': return `<pre class="ncode"><code>${esc(plainRt(b.rich))}</code></pre>`;
      case 'equation': return `<pre class="ncode"><code>${esc(plainRt(b.rich))}</code></pre>`;
      case 'image':
        return url ? `<figure class="nimg"><img src="${esc(url)}" alt="${esc(plainRt(b.caption))}" loading="lazy">${b.caption?.length ? `<figcaption>${rt(b.caption)}</figcaption>` : ''}</figure>` : '';
      case 'video': case 'file': case 'pdf': case 'audio': case 'bookmark': case 'embed': case 'link_preview':
        return url ? `<a class="nlink" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">🔗</span><span>${b.caption?.length ? rt(b.caption) : esc(url)}</span></a>` : '';
      case 'child_page':
        return `<button class="nlink" data-notion-open="${esc(b.id)}" data-title="${esc(b.title)}"><span aria-hidden="true">📄</span><span>${esc(b.title || 'Sem título')}</span></button>`;
      case 'link_to_page':
        return b.pageId ? `<button class="nlink" data-notion-open="${esc(b.pageId)}" data-title="Página vinculada"><span aria-hidden="true">↗</span><span>Página vinculada</span></button>` : '';
      case 'child_database':
        return `<div class="nlink nlink--muted"><span aria-hidden="true">🗃️</span><span>${esc(b.title || 'Banco de dados')} — abra no Notion para ver</span></div>`;
      case 'table': {
        const rows = (b.children || []).filter((r) => r.type === 'table_row');
        if (!rows.length) return '';
        const cell = (tag, c) => `<${tag}>${rt(c)}</${tag}>`;
        return `<div class="ntable-wrap"><table class="ntable">${rows.map((r, i) =>
          `<tr>${(r.cells || []).map((c) => cell(b.header && i === 0 ? 'th' : 'td', c)).join('')}</tr>`).join('')}</table></div>`;
      }
      case 'column_list':
        return `<div class="ncols">${(b.children || []).map((col) => `<div class="ncol">${nBlocks(col.children)}</div>`).join('')}</div>`;
      case 'column': case 'synced_block': return kids;
      default: return '';
    }
  }

  function renderNotionBody(nid) {
    const meta = notionMeta(nid);
    const cached = notionCache[nid];
    const loading = ui.notionLoading.has(nid);
    const err = ui.notionErrors[nid];
    const url = safeUrl(meta?.url);
    let content;
    if (cached) {
      content = `<div class="editor editor--readonly">${nBlocks(cached.blocks) || '<p class="side-empty">Esta página está vazia.</p>'}</div>
        ${cached.truncated ? '<p class="dlg__note">Página muito longa: mostrando só o começo. Abra no Notion para ver tudo.</p>' : ''}`;
    } else if (err) {
      content = '';
    } else {
      content = '<div class="nskeleton" aria-label="Carregando página do Notion"><span></span><span></span><span></span><span></span></div>';
    }
    $('#pageWrap').innerHTML = `<article class="page page--notion">
      <div class="page__icon page__icon--static" aria-hidden="true">${iconHTML(meta?.icon, 'nicon--lg')}</div>
      <h1 class="page__title">${esc(meta?.title || 'Sem título')}</h1>
      <div class="page__meta">
        <span class="notion-badge"><span class="notion-mark" aria-hidden="true">N</span>Notion · somente leitura</span>
        <span>${loading ? 'Carregando…' : cached ? `Atualizada ${relTime(cached.fetchedAt)}` : ''}</span>
        <span class="spacer"></span>
        <button class="link-btn" data-notion-refresh="${esc(nid)}" ${loading ? 'disabled' : ''}>Atualizar</button>
        ${cached ? `<button class="link-btn" data-notion-import="${esc(nid)}">Copiar para o Mhytos</button>` : ''}
        ${url ? `<a class="link-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Abrir no Notion ↗</a>` : ''}
      </div>
      ${err ? `<div class="acct-warn"><b>Não deu para carregar${cached ? ' a versão mais nova' : ''}.</b><p>${esc(err)}</p>
        ${/conta|Supabase/.test(err) ? '<p><button class="link-btn" data-action="account">Abrir sincronização</button></p>' : ''}</div>` : ''}
      ${content}
    </article>`;
  }

  /** Cria uma página editável do Mhytos a partir de uma página do Notion. */
  function notionToBlocks(list = [], out = []) {
    const map = {
      paragraph: 'text', heading_1: 'h1', heading_2: 'h2', heading_3: 'h3', bulleted_list_item: 'bullet',
      numbered_list_item: 'numbered', to_do: 'todo', quote: 'quote', callout: 'callout', toggle: 'bullet',
    };
    for (const b of list) {
      const text = plainRt(b.rich).replace(/\n/g, ' ');
      if (b.type === 'divider') out.push(blk('divider'));
      else if (map[b.type]) { if (text || b.type !== 'paragraph') out.push(blk(map[b.type], text, !!b.checked)); }
      else if (b.type === 'code' || b.type === 'equation') out.push(blk('quote', text));
      else if (b.url && ['image', 'video', 'file', 'pdf', 'audio', 'bookmark', 'embed', 'link_preview'].includes(b.type)) out.push(blk('text', `${plainRt(b.caption) || 'Link'}: ${b.url}`));
      else if (b.type === 'child_page' || b.type === 'child_database') out.push(blk('text', `📄 ${b.title}`));
      else if (b.type === 'table') (b.children || []).forEach((r) => out.push(blk('bullet', (r.cells || []).map(plainRt).join(' | '))));
      if (b.children?.length && b.type !== 'table') notionToBlocks(b.type === 'column_list' ? b.children.flatMap((c) => c.children || []) : b.children, out);
    }
    return out;
  }
  function importNotion(nid) {
    const cached = notionCache[nid], meta = notionMeta(nid);
    if (!cached) return;
    const blocks = notionToBlocks(cached.blocks);
    const p = {
      id: uid(), icon: meta?.icon?.emoji || '📄', title: meta?.title || 'Sem título', area: ui.areaFilter,
      blocks: blocks.length ? blocks : [blk('text')], updatedAt: Date.now(),
    };
    state.pages.unshift(p);
    openPage(p.id);
    renderPanelDocs();
    toast('Cópia criada no Mhytos — editar aqui não altera o Notion');
  }

  /* ---------- Busca de páginas do Notion ---------- */
  let notionSearchTimer;
  function openNotionSearch() {
    const body = $('#notionBody');
    if (!window.MhytosSync?.ready()) {
      body.innerHTML = `<p class="dlg__lead">Para abrir suas páginas do Notion aqui dentro, o Mhytos precisa estar com a <b>sincronização ativa e sua conta conectada</b> — o acesso ao Notion fica guardado com segurança no Supabase.</p>
        <p class="dlg__note">O passo a passo está no README, na seção “Integração com o Notion”.</p>
        <div class="dlg__actions"><span class="spacer"></span><button type="button" class="btn btn--dark" data-close-then="account">Abrir sincronização</button></div>`;
    } else {
      body.innerHTML = `<label class="notion-search"><span class="sr-only">Buscar no Notion</span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="search" id="notionQuery" placeholder="Buscar páginas pelo título…" autocomplete="off"></label>
        <ul class="notion-results" id="notionResults" aria-live="polite"></ul>
        <p class="field-hint" style="margin-top:0">Só aparecem páginas compartilhadas com a integração “Mhytos” no Notion.</p>`;
      searchNotion('');
    }
    $('#notionDialog').showModal();
    $('#notionQuery')?.focus();
  }
  async function searchNotion(query) {
    const list = $('#notionResults');
    if (!list) return;
    list.innerHTML = '<li class="side-empty">Buscando…</li>';
    try {
      const data = await window.MhytosSync.invoke('notion', { action: 'search', query });
      if ($('#notionQuery') && $('#notionQuery').value.trim() !== query) return;   // resposta antiga
      ui.notionResults = data.results || [];
      list.innerHTML = ui.notionResults.length
        ? ui.notionResults.map((p, i) => `<li><button class="notion-result" data-notion-pick="${i}">
            <span class="notion-result__icon" aria-hidden="true">${iconHTML(p.icon)}</span>
            <span class="notion-result__txt"><b>${esc(p.title)}</b>${p.edited ? `<small>Editada ${relTime(Date.parse(p.edited))}</small>` : ''}</span>
            ${state.notionPages.some((x) => x.id === p.id) ? '<span class="notion-result__tag">Na lista</span>' : ''}
          </button></li>`).join('')
        : `<li class="side-empty">${query ? 'Nada encontrado com esse título.' : 'Nenhuma página compartilhada com a integração ainda.'}</li>`;
    } catch (e) {
      list.innerHTML = `<li class="field-error">${esc(notionErrorText(e))}</li>`;
    }
  }

  function renderNotionList() {
    const el = $('#notionList');
    if (!el) return;
    const active = state.view === 'paginas' ? state.activePage : null;
    el.innerHTML = state.notionPages.length
      ? state.notionPages.map((p) => `<li class="side-row">
          <button class="side-item ${active === `notion:${p.id}` ? 'is-active' : ''}" data-open-page="notion:${esc(p.id)}">
            <span class="side-item__icon" aria-hidden="true">${iconHTML(p.icon, 'nicon--sm')}</span><span class="side-item__label">${esc(p.title)}</span></button>
          <button class="icon-btn icon-btn--xs side-row__x" data-notion-forget="${esc(p.id)}" aria-label="Tirar ${esc(p.title)} da lista">${svg(ICON.x, 12)}</button></li>`).join('')
      : '<li><button class="side-item side-item--ghost" data-action="notion-search"><span class="side-item__icon" aria-hidden="true">＋</span><span class="side-item__label">Abrir páginas do Notion</span></button></li>';
  }

  /* ---------- Ações de páginas ---------- */
  function openPage(id) {
    if (isNotionTab(id)) { openNotion(notionMeta(id.slice(7)) || { id: id.slice(7), title: 'Página do Notion' }, false); return; }
    if (!getPage(id)) return;
    if (!state.openTabs.includes(id)) state.openTabs.push(id);
    state.activePage = id;
    save();
    if (state.view !== 'paginas') setView('paginas'); else renderPagesView();
  }
  function newPage() {
    const p = { id: uid(), icon: '📄', title: '', area: ui.areaFilter, blocks: [blk('text')], updatedAt: Date.now() };
    state.pages.unshift(p);
    openPage(p.id);
    renderPanelDocs();
    requestAnimationFrame(() => $('#pageTitle')?.focus());
  }
  function closeTab(id) {
    const i = state.openTabs.indexOf(id);
    if (i < 0) return;
    state.openTabs.splice(i, 1);
    if (state.activePage === id) state.activePage = state.openTabs[Math.max(0, i - 1)] || null;
    save();
    renderPagesView();
  }
  function deletePage(id) {
    const i = state.pages.findIndex((p) => p.id === id);
    if (i < 0) return;
    const [p] = state.pages.splice(i, 1);
    const tabIdx = state.openTabs.indexOf(id);
    state.openTabs = state.openTabs.filter((x) => x !== id);
    if (state.activePage === id) state.activePage = state.openTabs[Math.max(0, tabIdx - 1)] || null;
    save(); renderPagesView(); renderPanelDocs();
    toast(`Página “${p.title || 'Sem título'}” excluída`, {
      label: 'Desfazer',
      fn: () => { state.pages.splice(i, 0, p); openPage(p.id); renderPanelDocs(); },
    });
  }
  function toggleEmoji(anchor) {
    const pop = $('#emojiPop');
    if (!pop.hidden) { pop.hidden = true; return; }
    pop.innerHTML = EMOJIS.map((x) => `<button type="button" data-emoji="${x}" aria-label="Usar ${x}">${x}</button>`).join('');
    pop.hidden = false;
    const r = anchor.getBoundingClientRect();
    pop.style.top = `${r.bottom + 6}px`;
    pop.style.left = `${Math.min(r.left, innerWidth - pop.offsetWidth - 12)}px`;
    pop.querySelector('button')?.focus();
  }
  function setIcon(emoji) {
    const p = curPage();
    if (!p) return;
    p.icon = emoji;
    $('#emojiPop').hidden = true;
    $('#pageIcon').textContent = emoji;
    touch(); renderTabs(); renderPageList(); renderPanelDocs();
    $('#pageIcon').focus();
  }

  /* =========================================================
     NAVEGAÇÃO E FILTROS
     ========================================================= */
  function setView(v) {
    state.view = v;
    save(false);
    $$('[data-view-panel]').forEach((s) => { s.hidden = s.dataset.viewPanel !== v; });
    $$('.rail__btn[data-view]').forEach((b) => {
      const on = b.dataset.view === v;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    closeSlash();
    if (v === 'paginas') renderPagesView(); else renderPageList();
    $('#main').scrollTop = 0;
  }
  function setMode(mode) {
    state.agendaMode = mode;
    save(false);
    if (mode === 'mes') ui.month = firstOfMonth(fromISO(ui.weekStart));
    renderAgenda(); renderMiniCal();
  }
  function setFilter(areaId) {
    ui.areaFilter = areaId || null;
    renderAreas(); renderTasks(); renderAgenda(); renderMiniCal(); renderNext(); renderPanel();
  }
  function step(dir) {
    if (state.agendaMode === 'mes') {
      ui.month = new Date(ui.month.getFullYear(), ui.month.getMonth() + dir, 1);
      ui.calMonth = ui.month;
    } else {
      ui.weekStart = toISO(addDays(fromISO(ui.weekStart), dir * 7));
      ui.calMonth = firstOfMonth(fromISO(ui.weekStart));
    }
    renderAgenda(); renderMiniCal();
  }
  function goToday() {
    ui.weekStart = todayISO();
    ui.month = firstOfMonth(new Date());
    ui.calMonth = ui.month;
    if (state.view !== 'agenda') setView('agenda');
    renderAgenda(); renderMiniCal();
  }
  function openDay(iso) {
    ui.weekStart = iso;
    ui.calMonth = firstOfMonth(fromISO(iso));
    state.agendaMode = 'semana';
    save(false);
    if (state.view !== 'agenda') setView('agenda');
    renderAgenda(); renderMiniCal();
  }

  /* =========================================================
     TAREFAS: ações
     ========================================================= */
  function toggleTask(id, done) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    t.done = done;
    t.doneAt = done ? Date.now() : null;
    save();
    setTimeout(() => { renderTasks(); renderAreas(); renderPanel(); }, 180);
    if (done) toast('Tarefa concluída', { label: 'Desfazer', fn: () => toggleTask(id, false) });
  }
  function deleteTask(id) {
    const i = state.tasks.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [t] = state.tasks.splice(i, 1);
    save(); renderTasks(); renderAreas(); renderPanel();
    toast('Tarefa excluída', { label: 'Desfazer', fn: () => { state.tasks.splice(i, 0, t); save(); renderTasks(); renderAreas(); renderPanel(); } });
  }

  /* =========================================================
     DIÁLOGOS
     ========================================================= */
  function fillAreaSelects() {
    $$('.area-select').forEach((s) => { s.innerHTML = AREAS.map((a) => `<option value="${a.id}">${a.name}</option>`).join(''); });
  }
  function showError(id, msg, field) {
    $(id).textContent = msg;
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  }
  function clearErrors(form, id) {
    $(id).textContent = '';
    $$('[aria-invalid]', form).forEach((f) => f.removeAttribute('aria-invalid'));
  }
  function nextSlot() {
    const h = new Date().getHours() + 1;
    return h >= 23 ? ['09:00', '10:00'] : [`${pad(h)}:00`, `${pad(h + 1)}:00`];
  }

  function openEventDialog(opts = {}) {
    const form = $('#eventForm'), F = form.elements;
    form.reset(); clearErrors(form, '#eventError');
    const e = opts.id ? state.events.find((x) => x.id === opts.id) : null;
    $('#eventDialogTitle').textContent = e ? 'Editar evento' : 'Novo evento';
    $('#eventDelete').hidden = !e;
    const [s, en] = nextSlot();
    F.eid.value = e?.id || '';
    F.title.value = e?.title || '';
    F.area.value = e?.area || ui.areaFilter || 'trabalho';
    F.date.value = e?.date || opts.date || (state.agendaMode === 'semana' ? ui.weekStart : todayISO());
    F.start.value = e ? (e.start || '') : s;
    F.end.value = e ? (e.end || '') : en;
    F.location.value = e?.location || '';
    $('#eventDialog').showModal();
    F.title.focus();
  }

  function openTaskDialog(opts = {}) {
    const form = $('#taskForm'), F = form.elements;
    form.reset(); clearErrors(form, '#taskError');
    const t = opts.id ? state.tasks.find((x) => x.id === opts.id) : null;
    $('#taskDialogTitle').textContent = t ? 'Editar tarefa' : 'Nova tarefa';
    $('#taskDelete').hidden = !t;
    F.tid.value = t?.id || '';
    F.title.value = t?.title || '';
    F.area.value = t?.area || opts.area || ui.areaFilter || 'trabalho';
    F.due.value = t ? (t.due || '') : todayISO();
    F.priority.value = t?.priority || 'normal';
    $('#taskDialog').showModal();
    F.title.focus();
  }

  function bindDialogs() {
    $('#eventForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target, F = form.elements;
      clearErrors(form, '#eventError');
      const title = F.title.value.trim(), date = F.date.value, start = F.start.value, end = F.end.value;
      if (!title) return showError('#eventError', 'Dê um título ao evento.', F.title);
      if (!date) return showError('#eventError', 'Escolha a data do evento.', F.date);
      if (end && !start) return showError('#eventError', 'Defina o horário de início.', F.start);
      if (start && end && toMin(end) <= toMin(start)) return showError('#eventError', 'O fim precisa ser depois do início.', F.end);

      const data = { title, area: F.area.value, date, start, end, location: F.location.value.trim() };
      const existing = state.events.find((x) => x.id === F.eid.value);
      if (existing) Object.assign(existing, data);
      else state.events.push({ id: uid(), calendar: 'local', ...data });
      save();
      $('#eventDialog').close();
      renderAgenda(); renderMiniCal(); renderNext();
      toast(existing ? 'Evento atualizado' : 'Evento criado', { label: 'Ver dia', fn: () => openDay(date) });
    });

    $('#eventDelete').addEventListener('click', () => {
      const id = $('#eventForm').elements.eid.value;
      const i = state.events.findIndex((x) => x.id === id);
      if (i < 0) return;
      const [e] = state.events.splice(i, 1);
      save();
      $('#eventDialog').close();
      renderAgenda(); renderMiniCal(); renderNext();
      toast('Evento excluído', { label: 'Desfazer', fn: () => { state.events.splice(i, 0, e); save(); renderAgenda(); renderMiniCal(); renderNext(); } });
    });

    $('#taskForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target, F = form.elements;
      clearErrors(form, '#taskError');
      const title = F.title.value.trim();
      if (!title) return showError('#taskError', 'Dê um título à tarefa.', F.title);
      const data = { title, area: F.area.value, due: F.due.value || null, priority: F.priority.value };
      const existing = state.tasks.find((x) => x.id === F.tid.value);
      if (existing) Object.assign(existing, data);
      else state.tasks.push({ id: uid(), done: false, doneAt: null, ...data });
      save();
      $('#taskDialog').close();
      renderTasks(); renderAreas(); renderPanel();
      toast(existing ? 'Tarefa atualizada' : `Tarefa criada em ${AREA[data.area].name}`);
    });

    $('#taskDelete').addEventListener('click', () => {
      const id = $('#taskForm').elements.tid.value;
      $('#taskDialog').close();
      deleteTask(id);
    });

    $('#calForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.target, F = form.elements;
      clearErrors(form, '#calError');
      const name = F.name.value.trim(), file = F.file.files[0];
      if (!name) return showError('#calError', 'Dê um nome à agenda.', F.name);
      if (!file) return showError('#calError', 'Escolha um arquivo .ics.', F.file);
      let parsed;
      try { parsed = parseICS(await file.text()); }
      catch { return showError('#calError', 'Não consegui ler este arquivo. Ele é um .ics válido?', F.file); }
      if (!parsed.length) return showError('#calError', 'Nenhum evento encontrado neste arquivo.', F.file);

      const min = toISO(addDays(new Date(), -60)), max = toISO(addDays(new Date(), 365));
      const cal = { id: uid(), name, visible: true, count: 0 };
      const evs = parsed
        .map((p) => ({
          id: uid(), calendar: cal.id, area: F.area.value,
          title: p.title || '(sem título)', location: p.location || '',
          date: toISO(p.start.date),
          start: p.start.allDay ? '' : `${pad(p.start.date.getHours())}:${pad(p.start.date.getMinutes())}`,
          end: p.start.allDay || !p.end || p.end.allDay ? '' : `${pad(p.end.date.getHours())}:${pad(p.end.date.getMinutes())}`,
        }))
        .filter((e) => e.date >= min && e.date <= max)
        .map((e) => (e.end && toMin(e.end) <= toMin(e.start) ? { ...e, end: '' } : e));
      if (!evs.length) return showError('#calError', 'Os eventos deste arquivo estão fora do período exibido (últimos 60 dias até o próximo ano).', F.file);

      cal.count = evs.length;
      state.calendars.push(cal);
      state.events.push(...evs);
      save();
      $('#calDialog').close();
      renderCals(); renderAgenda(); renderMiniCal(); renderNext();
      toast(`${evs.length} eventos importados de “${name}”`);
    });

    // Remove o estado de erro ao digitar
    $$('.dlg input, .dlg select').forEach((f) => f.addEventListener('input', () => f.removeAttribute('aria-invalid')));
  }

  /* ---------- Importação .ics ---------- */
  function parseICS(text) {
    const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
    const out = [];
    let cur = null;
    const unesc = (v) => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') cur = {};
      else if (line === 'END:VEVENT') { if (cur?.start) out.push(cur); cur = null; }
      else if (cur) {
        const idx = line.indexOf(':');
        if (idx < 0) continue;
        const key = line.slice(0, idx).split(';')[0].toUpperCase();
        const val = line.slice(idx + 1);
        if (key === 'SUMMARY') cur.title = unesc(val);
        else if (key === 'LOCATION') cur.location = unesc(val);
        else if (key === 'DTSTART') cur.start = parseICSDate(val);
        else if (key === 'DTEND') cur.end = parseICSDate(val);
      }
    }
    return out.filter((e) => e.start);
  }
  function parseICSDate(v) {
    const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
    if (!m) return null;
    const [, y, mo, d, h, mi, s, z] = m;
    if (!h) return { date: new Date(+y, mo - 1, +d), allDay: true };
    const date = z ? new Date(Date.UTC(+y, mo - 1, +d, +h, +mi, +(s || 0))) : new Date(+y, mo - 1, +d, +h, +mi, +(s || 0));
    return { date, allDay: false };
  }
  function removeCalendar(id) {
    const i = state.calendars.findIndex((c) => c.id === id);
    if (i < 0) return;
    const [cal] = state.calendars.splice(i, 1);
    const removed = state.events.filter((e) => e.calendar === id);
    state.events = state.events.filter((e) => e.calendar !== id);
    save(); renderCals(); renderAgenda(); renderMiniCal(); renderNext();
    toast(`Agenda “${cal.name}” removida`, {
      label: 'Desfazer',
      fn: () => { state.calendars.splice(i, 0, cal); state.events.push(...removed); save(); renderCals(); renderAgenda(); renderMiniCal(); renderNext(); },
    });
  }

  /* =========================================================
     BACKUP (exportar / restaurar JSON)
     ========================================================= */
  function renderBackupStats() {
    const last = state.lastBackup ? new Date(state.lastBackup) : null;
    $('#backupStats').innerHTML = `
      <li><b>${state.tasks.length}</b>tarefas</li>
      <li><b>${state.events.length}</b>eventos</li>
      <li><b>${state.pages.length}</b>páginas</li>
      <li class="backup-stats__last">Último backup <b>${last ? `${pad(last.getDate())}/${pad(last.getMonth() + 1)}/${last.getFullYear()} às ${pad(last.getHours())}:${pad(last.getMinutes())}` : 'nunca'}</b></li>`;
  }
  function openBackupDialog() {
    $('#backupError').textContent = '';
    $('#backupImport').value = '';
    renderBackupStats();
    $('#backupDialog').showModal();
  }
  function exportBackup() {
    state.lastBackup = Date.now();
    persist();
    const payload = { app: 'mhytos', exportedAt: new Date().toISOString(), data: state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mhytos-backup-${todayISO()}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    renderBackupStats();
    toast('Backup baixado');
  }
  function validBackup(obj) {
    const d = obj && obj.app === 'mhytos' ? obj.data : null;
    return d && d.version === 1 && Array.isArray(d.tasks) && Array.isArray(d.events) && Array.isArray(d.pages) ? d : null;
  }
  function replaceState(data) {
    Object.keys(state).forEach((k) => delete state[k]);
    Object.assign(state, seedDefaults(), data);
    persist();
    ui.areaFilter = null;
    ui.dismissed.clear();
    renderAll();
    setView(state.view || 'agenda');
  }
  function seedDefaults() {
    return {
      view: 'agenda', agendaMode: 'mes', mktCats: Object.keys(MKT.CATS), openTabs: [], activePage: null,
      calendars: [{ id: 'local', name: 'Mhytos', visible: true, count: 0 }], notes: '', notionPages: [],
    };
  }
  async function importBackup(file) {
    $('#backupError').textContent = '';
    let data;
    try { data = validBackup(JSON.parse(await file.text())); } catch { data = null; }
    if (!data) {
      $('#backupError').textContent = 'Este arquivo não é um backup válido do Mhytos.';
      $('#backupImport').value = '';
      return;
    }
    const previous = JSON.parse(JSON.stringify(state));
    replaceState(data);
    window.MhytosSync?.changed();
    $('#backupDialog').close();
    toast(`Backup restaurado: ${data.tasks.length} tarefas, ${data.pages.length} páginas`, {
      label: 'Desfazer', fn: () => { replaceState(previous); window.MhytosSync?.changed(); toast('Dados anteriores de volta'); },
    });
  }

  /* =========================================================
     POMODORO (foco de 25 min)
     ========================================================= */
  const pomo = { total: 25 * 60, left: 25 * 60, timer: null };
  function renderPomo() {
    const mm = pad(Math.floor(pomo.left / 60)), ss = pad(pomo.left % 60);
    $('#pomoTime').textContent = `${mm}:${ss}`;
    $('#pomoIcon').innerHTML = svg(pomo.timer ? ICON.pause : ICON.play, 14, 2.6);
    const btn = $('#pomoBtn');
    btn.classList.toggle('is-running', !!pomo.timer);
    btn.setAttribute('aria-label', pomo.timer ? 'Pausar foco' : 'Iniciar foco de 25 minutos');
    document.title = pomo.timer ? `${mm}:${ss} · Mhytos` : 'Mhytos';
  }
  function togglePomo() {
    if (pomo.timer) { clearInterval(pomo.timer); pomo.timer = null; }
    else {
      pomo.timer = setInterval(() => {
        pomo.left -= 1;
        if (pomo.left <= 0) {
          clearInterval(pomo.timer); pomo.timer = null; pomo.left = pomo.total;
          toast('Foco concluído! Hora de uma pausa ☕');
        }
        renderPomo();
      }, 1000);
    }
    renderPomo();
  }
  function resetPomo() { clearInterval(pomo.timer); pomo.timer = null; pomo.left = pomo.total; renderPomo(); }

  /* =========================================================
     TOAST
     ========================================================= */
  let toastTimer;
  function toast(msg, action) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
    if (action) t.querySelector('button').addEventListener('click', () => { hideToast(); action.fn(); });
    t.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, action ? 5000 : 2600);
  }
  function hideToast() { $('#toast').classList.remove('is-visible'); }

  /* =========================================================
     ASSISTENTE (Claude) — conversa sobre a agenda e as tarefas
     A chave da API fica no Supabase (função "claude"); o site só
     envia a conversa e um retrato do painel.
     ========================================================= */
  const CHAT_KEY = 'mhytos:assistant';
  const ASK_IDEAS = ['O que tenho hoje?', 'Planeje minha semana', 'O que está atrasado?', 'Quanto tempo livre tenho amanhã?'];
  const chat = { messages: loadChat(), busy: false, abort: null, paintQueued: false };

  function loadChat() {
    try { const c = JSON.parse(localStorage.getItem(CHAT_KEY)); return Array.isArray(c) ? c.slice(-40) : []; } catch { return []; }
  }
  function saveChat() {
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(chat.messages.slice(-40))); } catch { /* sem espaço: segue só na memória */ }
  }
  const assistOpen = () => !$('#assist').hidden;

  function toggleAssistant(force) {
    const open = force ?? !assistOpen();
    $('#assist').hidden = !open;
    $('#assistBtn').setAttribute('aria-expanded', String(open));
    if (open) { renderChat(); $('#assistInput').focus(); }
    else $('#assistBtn').focus();
  }

  // Retrato do painel que vai junto com a pergunta (só o necessário).
  function assistantContext() {
    const now = new Date(), today = todayISO();
    const from = toISO(addDays(now, -7)), to = toISO(addDays(now, 30));
    const day = (iso) => `${iso} (${WEEK_SHORT[fromISO(iso).getDay()].toLowerCase()})`;
    const areaName = (id) => AREA[id]?.name || 'Sem área';
    const calName = (id) => state.calendars.find((c) => c.id === id)?.name || 'Mhytos';

    const events = state.events
      .filter((e) => e.date >= from && e.date <= to)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || ''))
      .slice(0, 200)
      .map((e) => [
        `- ${day(e.date)}`,
        e.start ? `${e.start}${e.end ? `–${e.end}` : ''}` : 'dia todo',
        e.title, areaName(e.area),
        e.location ? `local: ${e.location}` : '',
        `agenda: ${calName(e.calendar)}`,
      ].filter(Boolean).join(' · '));

    const open = state.tasks.filter((t) => !t.done).sort(byDue).slice(0, 200).map((t) => [
      `- [${areaName(t.area)}] ${t.title}`,
      t.due ? `prazo ${day(t.due)}${t.due < today ? ' — ATRASADA' : ''}` : 'sem prazo',
      t.priority === 'alta' ? 'prioridade alta' : '',
    ].filter(Boolean).join(' · '));

    const weekAgo = addDays(now, -7).getTime();
    const done = state.tasks.filter((t) => t.done && t.doneAt && t.doneAt >= weekAgo)
      .sort((a, b) => b.doneAt - a.doneAt).slice(0, 40)
      .map((t) => `- [${areaName(t.area)}] ${t.title} · concluída em ${day(toISO(new Date(t.doneAt)))}`);

    const mkt = mktBetween(today, toISO(addDays(now, 30))).slice(0, 25)
      .map((m) => `- ${day(m.date)} · ${m.name} (${MKT.CATS[m.cat]?.name || m.cat})`);

    const none = '- (nada)';
    return [
      `Áreas: ${AREAS.map((a) => a.name).join(', ')}.`,
      `\nEventos de ${day(from)} a ${day(to)}:`, ...(events.length ? events : [none]),
      '\nTarefas em aberto:', ...(open.length ? open : [none]),
      '\nTarefas concluídas nos últimos 7 dias:', ...(done.length ? done : [none]),
      '\nDatas comemorativas e de marketing nos próximos 30 dias:', ...(mkt.length ? mkt : [none]),
    ].join('\n');
  }

  function assistantNow() {
    const n = new Date();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    return `${WEEK_LONG[n.getDay()]}, ${toISO(n)} ${pad(n.getHours())}:${pad(n.getMinutes())}${tz ? ` (fuso ${tz})` : ''}`;
  }

  // Markdown mínimo e seguro: escapa tudo, depois aplica **negrito** e listas.
  function mdLite(text) {
    const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    const out = [];
    let list = null;
    const flush = () => { if (list) { out.push(`<${list.tag}>${list.items.join('')}</${list.tag}>`); list = null; } };
    for (const raw of String(text).split('\n')) {
      const line = raw.trim();
      const m = line.match(/^(?:([-*•])|(\d+)[.)])\s+(.*)$/);
      if (m) {
        const tag = m[2] ? 'ol' : 'ul';
        if (!list || list.tag !== tag) { flush(); list = { tag, items: [] }; }
        list.items.push(`<li>${inline(m[3])}</li>`);
        continue;
      }
      flush();
      if (line) out.push(`<p>${inline(line.replace(/^#+\s*/, ''))}</p>`);
    }
    flush();
    return out.join('');
  }

  function assistErrorText(code, message) {
    switch (code) {
      case 'not_configured': return 'A sincronização não está configurada neste site.';
      case 'not_logged': return 'Entre na sua conta do Mhytos para usar o assistente.';
      case 'function_missing': return 'A função “claude” ainda não foi publicada no Supabase.';
      case 'claude_not_configured': return 'Falta guardar a chave da API do Claude no Supabase (secret ANTHROPIC_API_KEY).';
      case 'network': return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
      default: return message || 'Algo deu errado. Tente de novo.';
    }
  }

  function chatPayload() {
    const out = [];
    for (const m of chat.messages) {
      if ((m.role !== 'user' && m.role !== 'assistant') || !m.content) continue;
      const last = out[out.length - 1];
      if (last && last.role === m.role) last.content += `\n\n${m.content}`; // junta mensagens seguidas do mesmo lado
      else out.push({ role: m.role, content: m.content });
    }
    return out;
  }

  function msgHTML(m, i) {
    if (m.role === 'user') return `<div class="msg msg--user">${esc(m.content)}</div>`;
    if (m.role === 'error') {
      const login = m.code === 'not_logged' || m.code === 'not_configured';
      return `<div class="msg msg--error" role="alert">${esc(m.content)}${login ? '<br><button class="btn btn--sm btn--dark" data-action="account">Entrar</button>' : ''}</div>`;
    }
    const typing = chat.busy && i === chat.messages.length - 1 && !m.content;
    return `<div class="msg msg--bot" data-msg="${i}">${typing ? '<span class="typing" aria-label="Escrevendo"><i></i><i></i><i></i></span>' : mdLite(m.content)}${m.stopped ? '<span class="msg__stopped">Resposta interrompida.</span>' : ''}</div>`;
  }

  function renderChat() {
    const log = $('#assistLog');
    if (!chat.messages.length) {
      const ready = window.MhytosSync?.ready();
      log.innerHTML = `<div class="assist__empty">
        <p class="assist__hello">${greetingWord()}! <span>Em que posso ajudar com a sua agenda?</span></p>
        ${ready
          ? `<p class="assist__lead">Eu vejo seus eventos, tarefas e as datas de marketing do mês. Por enquanto só consulto e sugiro — não altero nada no painel.</p>
             <div class="assist__chips">${ASK_IDEAS.map((q) => `<button class="assist__chip" data-assist-ask="${esc(q)}">${esc(q)}</button>`).join('')}</div>`
          : `<p class="assist__lead">Para conversar com o assistente, entre na sua conta do Mhytos — a conexão com o Claude fica guardada com segurança no Supabase.</p>
             <div><button class="btn btn--sm btn--dark" data-action="account">Entrar</button></div>`}
      </div>`;
    } else {
      log.innerHTML = chat.messages.map(msgHTML).join('');
      log.scrollTop = log.scrollHeight;
    }
    const send = $('#assistSend');
    send.classList.toggle('is-stop', chat.busy);
    send.setAttribute('aria-label', chat.busy ? 'Parar resposta' : 'Enviar');
    send.innerHTML = chat.busy
      ? '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>';
  }
  function greetingWord() {
    const h = new Date().getHours();
    return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  }

  // Atualiza só a última resposta enquanto ela chega (no máximo uma vez por quadro).
  function paintReply() {
    if (chat.paintQueued) return;
    chat.paintQueued = true;
    requestAnimationFrame(() => {
      chat.paintQueued = false;
      const i = chat.messages.length - 1;
      const el = $(`#assistLog [data-msg="${i}"]`);
      if (!el) { renderChat(); return; }
      const log = $('#assistLog');
      const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
      el.innerHTML = mdLite(chat.messages[i].content);
      if (atBottom) log.scrollTop = log.scrollHeight;
    });
  }

  async function sendAssistant(text) {
    text = String(text || '').trim();
    if (!text || chat.busy) return;
    const input = $('#assistInput');
    input.value = ''; autosizeAssist();
    chat.messages.push({ role: 'user', content: text });
    if (!window.MhytosSync?.ready()) {
      const code = window.MhytosSync ? 'not_logged' : 'not_configured';
      chat.messages.push({ role: 'error', code, content: assistErrorText(code) });
      saveChat(); renderChat();
      return;
    }
    const reply = { role: 'assistant', content: '' };
    const payload = chatPayload();
    chat.messages.push(reply);
    chat.busy = true;
    chat.abort = new AbortController();
    renderChat();

    let failure = null;
    try {
      await window.MhytosSync.stream('claude', { messages: payload, context: assistantContext(), now: assistantNow() }, {
        signal: chat.abort.signal,
        onEvent: (ev) => {
          if (typeof ev.t === 'string') { reply.content += ev.t; paintReply(); }
          else if (ev.error) failure = { code: ev.error, message: ev.message };
        },
      });
    } catch (e) {
      if (e.name === 'AbortError') reply.stopped = true;
      else failure = { code: e.code, message: e.message };
    }
    chat.busy = false;
    chat.abort = null;
    if (!reply.content && !reply.stopped) chat.messages.splice(chat.messages.indexOf(reply), 1);
    if (failure) chat.messages.push({ role: 'error', code: failure.code, content: assistErrorText(failure.code, failure.message) });
    saveChat();
    renderChat();
    if (assistOpen()) input.focus();
  }

  function newChat() {
    chat.abort?.abort();
    chat.messages = [];
    saveChat();
    renderChat();
    $('#assistInput').focus();
  }

  function autosizeAssist() {
    const ta = $('#assistInput');
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`;
  }

  /* =========================================================
     MENU "+" (FAB)
     ========================================================= */
  function toggleFab(force) {
    const menu = $('#fabMenu'), btn = $('#fab');
    const open = force ?? menu.hidden;
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector('button').focus();
  }

  function runAction(action, ds = {}) {
    switch (action) {
      case 'new-task': openTaskDialog({ area: ds.area }); break;
      case 'new-event': openEventDialog({ date: ds.date }); break;
      case 'new-page': newPage(); break;
      case 'connect-cal':
        $('#calForm').reset(); clearErrors($('#calForm'), '#calError');
        $('#calForm').elements.area.value = ui.areaFilter || 'pessoal';
        $('#calDialog').showModal();
        break;
      case 'shortcuts': $('#shortcutsDialog').showModal(); break;
      case 'backup': openBackupDialog(); break;
      case 'account': window.MhytosSync?.open(); break;
      case 'notion-search': openNotionSearch(); break;
      case 'assistant': toggleAssistant(); break;
      default: break;
    }
  }

  /* =========================================================
     EVENTOS GLOBAIS
     ========================================================= */
  function bindEvents() {
    // Impede que o clique no menu "/" tire o foco do bloco
    $('#slashMenu').addEventListener('mousedown', (e) => e.preventDefault());

    document.addEventListener('click', (e) => {
      const q = (s) => e.target.closest(s);
      let el;

      if ((el = q('[data-slash]'))) { applySlash(+el.dataset.slash); return; }
      if ((el = q('[data-emoji]'))) { setIcon(el.dataset.emoji); return; }

      if (!q('#fabMenu') && !q('#fab') && !$('#fabMenu').hidden) toggleFab(false);
      if (!q('#emojiPop') && !q('#pageIcon')) $('#emojiPop').hidden = true;
      if (slash.open && !q('#slashMenu') && !q('.blk__text')) closeSlash();

      if (q('#fab')) { toggleFab(); return; }
      if ((el = q('[data-close]'))) { el.closest('dialog').close(); return; }
      if ((el = q('[data-close-then]'))) { el.closest('dialog').close(); runAction(el.dataset.closeThen); return; }
      if ((el = q('[data-notion-pick]'))) {
        const meta = ui.notionResults[+el.dataset.notionPick];
        $('#notionDialog').close();
        openNotion(meta);
        return;
      }
      if ((el = q('[data-notion-open]'))) { openNotion(notionMeta(el.dataset.notionOpen) || { id: el.dataset.notionOpen, title: el.dataset.title }); return; }
      if ((el = q('[data-notion-refresh]'))) { loadNotion(el.dataset.notionRefresh, true); return; }
      if ((el = q('[data-notion-import]'))) { importNotion(el.dataset.notionImport); return; }
      if ((el = q('[data-notion-forget]'))) { forgetNotion(el.dataset.notionForget); return; }
      if ((el = q('[data-assist-ask]'))) { sendAssistant(el.dataset.assistAsk); return; }
      if (q('#assistClose')) { toggleAssistant(false); return; }
      if (q('#assistNew')) { newChat(); return; }
      if ((el = q('[data-action]'))) { toggleFab(false); runAction(el.dataset.action, el.dataset); return; }
      if ((el = q('[data-view-link]'))) { e.preventDefault(); goToday(); return; }
      if ((el = q('[data-view]'))) { setView(el.dataset.view); return; }
      if ((el = q('[data-mode]'))) { setMode(el.dataset.mode); return; }
      if ((el = q('[data-mkt-cat]'))) {
        const c = el.dataset.mktCat;
        state.mktCats = state.mktCats.includes(c) ? state.mktCats.filter((x) => x !== c) : [...state.mktCats, c];
        save(); renderAgenda(); renderMiniCal(); renderPanel();
        return;
      }
      if ((el = q('[data-edit-event]'))) { openEventDialog({ id: el.dataset.editEvent }); return; }
      if ((el = q('[data-edit-task]'))) { openTaskDialog({ id: el.dataset.editTask }); return; }
      if ((el = q('[data-del-task]'))) { deleteTask(el.dataset.delTask); return; }
      if ((el = q('[data-dismiss]'))) { ui.dismissed.add(el.dataset.dismiss); renderNext(); return; }
      if ((el = q('[data-filter-area]'))) { const id = el.dataset.filterArea; setFilter(ui.areaFilter === id ? null : id); return; }
      if ((el = q('[data-chip]'))) { setFilter(el.dataset.chip || null); return; }
      if ((el = q('[data-open-day]'))) { openDay(el.dataset.openDay); return; }
      if ((el = q('[data-day]'))) { openDay(el.dataset.day); return; }
      if ((el = q('[data-close-tab]'))) { closeTab(el.dataset.closeTab); return; }
      if ((el = q('[data-open-page]'))) { openPage(el.dataset.openPage); return; }
      if ((el = q('[data-cal-remove]'))) { removeCalendar(el.dataset.calRemove); return; }
      if ((el = q('#pageIcon'))) { toggleEmoji(el); return; }
      if (q('#pageDelete')) { deletePage(state.activePage); return; }
      if (q('.editor__tail')) {
        const p = curPage(), last = p.blocks[p.blocks.length - 1];
        if (last && last.type === 'text' && !last.text) focusBlock(last.id);
        else { const nb = blk('text'); p.blocks.push(nb); editor().appendChild(blockEl(nb)); focusBlock(nb.id); touch(); }
        return;
      }
      if (q('#clearFilter')) { setFilter(null); return; }
      if (q('#prevBtn')) { step(-1); return; }
      if (q('#nextBtn')) { step(1); return; }
      if (q('#todayBtn')) { goToday(); return; }
      if (q('#minicalPrev')) { ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() - 1, 1); renderMiniCal(); return; }
      if (q('#minicalNext')) { ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() + 1, 1); renderMiniCal(); return; }
      if (q('#backupExport')) { exportBackup(); return; }
      if (q('#pomoBtn')) { togglePomo(); return; }
      if (q('#pomoReset')) { resetPomo(); }
    });

    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'backupImport' && t.files[0]) importBackup(t.files[0]);
      else if (t.matches('[data-toggle-task]')) toggleTask(t.dataset.toggleTask, t.checked);
      else if (t.matches('[data-cal-toggle]')) {
        const c = state.calendars.find((x) => x.id === t.dataset.calToggle);
        if (c) { c.visible = t.checked; save(); renderAgenda(); renderMiniCal(); renderNext(); }
      } else if (t.matches('[data-block-check]')) {
        const row = t.closest('.blk'), b = curPage().blocks[blockIdx(row.dataset.id)];
        b.checked = t.checked;
        row.classList.toggle('is-checked', t.checked);
        touch();
      } else if (t.id === 'pageArea') {
        const p = curPage();
        p.area = t.value || null;
        $('#pageAreaDot').style.background = p.area ? AREA[p.area].color : 'var(--muted-2)';
        touch();
      }
    });

    // Guarda quais listas de concluídas estão abertas
    document.addEventListener('toggle', (e) => {
      const d = e.target;
      if (d.matches?.('[data-done-area]')) {
        if (d.open) ui.doneOpen.add(d.dataset.doneArea); else ui.doneOpen.delete(d.dataset.doneArea);
      }
    }, true);

    // Editor de páginas
    const wrap = $('#pageWrap');
    wrap.addEventListener('input', (e) => {
      const el = e.target;
      if (el.id === 'pageTitle') {
        const p = curPage();
        if (el.textContent === '' && el.innerHTML !== '') el.innerHTML = '';
        p.title = readText(el).replace(/\n/g, ' ');
        touch(); renderTabs(); renderPageList(); renderPanelDocs();
      } else if (el.classList.contains('blk__text') && !e.isComposing) {
        onBlockInput(el);
      }
    });
    wrap.addEventListener('keydown', onEditorKeydown);
    wrap.addEventListener('paste', onEditorPaste);

    // Tarefa rápida
    $('#quickAdd').addEventListener('submit', (e) => {
      e.preventDefault();
      const F = e.target.elements, title = F.title.value.trim();
      if (!title) { F.title.focus(); return; }
      state.tasks.push({ id: uid(), title, area: F.area.value, due: F.due.value || null, priority: 'normal', done: false, doneAt: null });
      save();
      F.title.value = '';
      renderTasks(); renderAreas(); renderPanel();
      toast(`Tarefa criada em ${AREA[F.area.value].name}`);
    });

    // Busca no Notion (espera a pessoa parar de digitar)
    document.addEventListener('input', (e) => {
      if (e.target.id !== 'notionQuery') return;
      clearTimeout(notionSearchTimer);
      notionSearchTimer = setTimeout(() => searchNotion(e.target.value.trim()), 350);
    });

    // Notas rápidas
    $('#quickNotes').addEventListener('input', (e) => { state.notes = e.target.value; save(); });

    // Assistente
    $('#assistForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (chat.busy) chat.abort?.abort();
      else sendAssistant($('#assistInput').value);
    });
    $('#assistInput').addEventListener('input', autosizeAssist);
    $('#assistInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#assistForm').requestSubmit(); }
    });

    // Atalhos de teclado
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const busyUi = e.defaultPrevented || slash.open || !$('#emojiPop').hidden || !!document.querySelector('dialog[open]');
        closeSlash(); $('#emojiPop').hidden = true;
        if (!$('#fabMenu').hidden) { toggleFab(false); $('#fab').focus(); }
        else if (assistOpen() && !busyUi) { toggleAssistant(false); return; }
      }
      const t = e.target;
      if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      const k = e.key.toLowerCase();
      const map = {
        1: () => setView('agenda'), 2: () => setView('tarefas'), 3: () => setView('paginas'),
        a: () => toggleAssistant(true),
        n: () => openTaskDialog(), e: () => openEventDialog(), p: () => newPage(), t: () => goToday(),
        m: () => { if (state.view !== 'agenda') setView('agenda'); setMode('mes'); },
        s: () => { if (state.view !== 'agenda') setView('agenda'); setMode('semana'); },
        '?': () => $('#shortcutsDialog').showModal(),
      };
      if (map[k]) { e.preventDefault(); map[k](); }
    });

    // Atualiza a linha do "agora" e vira o dia à meia-noite
    let lastDay = todayISO();
    setInterval(() => {
      if (todayISO() !== lastDay) { lastDay = todayISO(); goToday(); renderAll(); return; }
      renderGreeting(); renderNext();
      if (state.view === 'agenda' && state.agendaMode === 'semana') renderAgenda();
    }, 60_000);
  }

  /* =========================================================
     INICIALIZAÇÃO
     ========================================================= */
  function renderAll() {
    renderSidebar();
    renderAgenda();
    renderTasks();
    renderPanel();
    renderPomo();
  }

  // Interface usada pela sincronização (js/sync.js)
  window.MhytosApp = { getState: () => state, load: replaceState, toast };

  fillAreaSelects();
  bindDialogs();
  bindEvents();
  renderAll();
  setView(state.view || 'agenda');
})();
