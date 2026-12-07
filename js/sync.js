/* =========================================================
   Mhytos — sincronização entre aparelhos (Supabase)
   O painel continua funcionando só com o localStorage; com login,
   o estado é enviado para a nuvem e baixado nos outros aparelhos.

   Regras:
   - Cada alteração local marca o aparelho como "sujo" e agenda um envio.
   - Antes de enviar, confere se a nuvem mudou desde a última sincronização.
     Se mudou e há alterações locais, pergunta o que fazer (nada é sobrescrito
     em silêncio).
   - No primeiro login de um aparelho, se já existem dados na nuvem, também pergunta.
   ========================================================= */
(() => {
  'use strict';

  const cfg = window.MHYTOS_CONFIG || {};
  const enabled = Boolean(cfg.supabaseUrl && cfg.supabaseKey);
  const TABLE = 'mhytos_state';
  const META_KEY = 'mhytos:sync';
  const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
  // Preferências deste aparelho: não viajam para a nuvem
  const LOCAL_KEYS = ['view', 'agendaMode', 'openTabs', 'activePage', 'lastBackup'];

  const $ = (s) => document.querySelector(s);
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ts = (iso) => new Date(iso).getTime();
  const fmt = (t) => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} às ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const App = () => window.MhytosApp;

  let meta = loadMeta();             // { syncedAt, dirty, lastSyncAt }
  let sb = null;
  let user = null;
  let status = enabled ? 'loading' : 'off';
  let lastError = '';
  let conflict = null;               // { remoteAt, firstTime }
  let busy = false;
  let applying = false;
  let changeSeq = 0;
  let pushTimer = null;
  let sentTo = '';

  function loadMeta() {
    try { return { syncedAt: 0, dirty: false, lastSyncAt: 0, ...JSON.parse(localStorage.getItem(META_KEY) || '{}') }; }
    catch { return { syncedAt: 0, dirty: false, lastSyncAt: 0 }; }
  }
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* sem espaço */ } }

  /* ---------- Chamado pelo app a cada alteração local ---------- */
  function changed() {
    if (applying) return;
    meta.dirty = true;
    changeSeq += 1;
    saveMeta();
    if (user && !conflict) {
      setStatus('pending');
      schedule();
    }
  }
  function schedule(delay = 1500) {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => syncNow(), delay);
  }

  /* ---------- Operações com a nuvem ---------- */
  async function fetchRemote(withData) {
    const { data, error } = await sb.from(TABLE).select(withData ? 'data, updated_at' : 'updated_at').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return data;
  }
  function snapshot() {
    const s = JSON.parse(JSON.stringify(App().getState()));
    LOCAL_KEYS.forEach((k) => delete s[k]);
    return s;
  }
  async function push() {
    const seq = changeSeq;
    const { data, error } = await sb.from(TABLE).upsert({ user_id: user.id, data: snapshot() }).select('updated_at').single();
    if (error) throw error;
    meta.syncedAt = ts(data.updated_at);
    meta.lastSyncAt = Date.now();
    if (seq === changeSeq) meta.dirty = false;   // houve alteração durante o envio? fica sujo
    saveMeta();
  }
  function pull(row) {
    const cur = App().getState();
    const merged = { ...row.data };
    LOCAL_KEYS.forEach((k) => { if (cur[k] !== undefined) merged[k] = cur[k]; });
    const pages = Array.isArray(merged.pages) ? merged.pages : [];
    const exists = (id) => String(id).startsWith('notion:') || pages.some((p) => p.id === id);
    merged.openTabs = (merged.openTabs || []).filter(exists);
    if (merged.activePage && !exists(merged.activePage)) merged.activePage = merged.openTabs[0] || null;
    applying = true;
    try { App().load(merged); } finally { applying = false; }
    meta.syncedAt = ts(row.updated_at);
    meta.lastSyncAt = Date.now();
    meta.dirty = false;
    saveMeta();
  }

  async function syncNow({ manual = false } = {}) {
    if (!user || busy || conflict) return;
    busy = true;
    clearTimeout(pushTimer);
    setStatus('syncing');
    try {
      const remote = await fetchRemote(false);
      const remoteAt = remote ? ts(remote.updated_at) : 0;
      if (!remote) {
        await push();                                   // primeira vez na nuvem
      } else if (!meta.syncedAt) {
        conflict = { remoteAt, firstTime: true };       // primeiro login neste aparelho
      } else if (remoteAt > meta.syncedAt) {
        if (meta.dirty) conflict = { remoteAt, firstTime: false };
        else {
          pull(await fetchRemote(true));
          App().toast('Dados atualizados de outro aparelho');
        }
      } else if (meta.dirty) {
        await push();
      } else {
        meta.lastSyncAt = Date.now();
        saveMeta();
      }
      lastError = '';
      setStatus(conflict ? 'conflict' : meta.dirty ? 'pending' : 'synced');
      if (conflict) open();
      else if (manual) App().toast('Tudo sincronizado');
    } catch (e) {
      lastError = friendly(e);
      setStatus('error');
    } finally {
      busy = false;
      if (!conflict && status !== 'error' && meta.dirty) schedule();
      render();
    }
  }

  async function resolve(choice) {
    if (!conflict) return;
    busy = true;
    setStatus('syncing');
    try {
      if (choice === 'cloud') {
        pull(await fetchRemote(true));
        App().toast('Dados da nuvem carregados');
      } else {
        await push();
        App().toast('Nuvem atualizada com os dados deste aparelho');
      }
      conflict = null;
      lastError = '';
      setStatus('synced');
    } catch (e) {
      lastError = friendly(e);
      setStatus('error');
    } finally {
      busy = false;
      render();
    }
  }

  function friendly(e) {
    const msg = String(e?.message || e || '');
    if (/rate limit/i.test(msg)) return 'Muitos e-mails enviados em pouco tempo. Aguarde alguns minutos e tente de novo.';
    if (/signups? not allowed|signup is disabled/i.test(msg)) return 'Novos cadastros estão desativados neste projeto.';
    if (e?.code === '42P01' || e?.code === 'PGRST205' || /relation .* does not exist|could not find the table/i.test(msg)) return 'A tabela do Mhytos não existe ainda: rode o arquivo supabase/schema.sql no SQL Editor do Supabase.';
    if (/failed to fetch|network|load failed/i.test(msg)) return 'Sem conexão com a nuvem. Suas alterações ficam salvas aqui e serão enviadas depois.';
    if (/invalid.*email|email.*invalid/i.test(msg)) return 'Este e-mail não parece válido.';
    return msg || 'Algo deu errado na sincronização.';
  }

  /* ---------- Login ---------- */
  async function sendLink(email) {
    lastError = '';
    busy = true; render();
    try {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) throw error;
      sentTo = email;
    } catch (e) {
      lastError = friendly(e);
    } finally {
      busy = false; render();
    }
  }
  async function signOut() {
    await sb.auth.signOut();
    conflict = null;
    sentTo = '';
    App().toast('Você saiu. Os dados continuam salvos neste aparelho.');
  }

  /* ---------- Interface ---------- */
  const LABEL = {
    off: 'Sincronização não configurada',
    loading: 'Carregando…',
    idle: 'Entre para sincronizar',
    pending: 'Alterações a enviar',
    syncing: 'Sincronizando…',
    synced: 'Sincronizado',
    error: 'Erro na sincronização',
    conflict: 'Escolha quais dados manter',
  };
  function setStatus(s) {
    status = s;
    const btn = $('#accountBtn');
    if (btn) {
      btn.dataset.status = s;
      btn.setAttribute('aria-label', `Conta e sincronização — ${LABEL[s]}`);
      btn.title = LABEL[s];
    }
    if ($('#accountDialog')?.open) render();
  }

  function render() {
    const body = $('#accountBody');
    if (!body) return;
    if (!enabled) {
      body.innerHTML = `<p class="dlg__lead">A sincronização ainda não foi configurada. Por enquanto, seus dados ficam só neste navegador.</p>
        <p class="dlg__note">Para ativar, crie um projeto no Supabase, rode <b>supabase/schema.sql</b> e preencha <b>js/config.js</b> — o passo a passo está no README.</p>`;
      return;
    }
    if (status === 'loading') { body.innerHTML = '<p class="dlg__lead">Conectando…</p>'; return; }
    const err = lastError ? `<p class="field-error">${esc(lastError)}</p>` : '';

    if (!user) {
      body.innerHTML = sentTo
        ? `<div class="acct-sent"><span aria-hidden="true">📬</span><div><b>Link enviado para ${esc(sentTo)}</b>
            <p>Abra o e-mail <b>neste aparelho</b> e clique no link para entrar. Pode levar um minuto; confira o spam.</p></div></div>
           <button type="button" class="link-btn" data-acct="reset">Usar outro e-mail</button>${err}`
        : `<p class="dlg__lead">Entre com seu e-mail para sincronizar o Mhytos entre computador e celular. Sem senha: enviamos um link de acesso.</p>
           <form class="acct-form" id="acctForm" novalidate>
             <label class="field"><span>E-mail</span><input type="email" name="email" autocomplete="email" placeholder="voce@exemplo.com" required></label>
             <button type="submit" class="btn btn--dark backup-btn" ${busy ? 'disabled' : ''}>${busy ? 'Enviando…' : 'Enviar link de acesso'}</button>
           </form>${err}`;
      return;
    }

    if (conflict) {
      body.innerHTML = `<div class="acct-warn"><b>${conflict.firstTime ? 'Já existem dados do Mhytos na nuvem.' : 'Este aparelho e a nuvem foram alterados ao mesmo tempo.'}</b>
          <p>Escolha qual versão manter. A outra será substituída — se tiver dúvida, <button type="button" class="link-btn" data-action="backup">baixe um backup</button> antes.</p></div>
        <button type="button" class="acct-choice" data-acct="cloud" ${busy ? 'disabled' : ''}>
          <b>${conflict.firstTime ? 'Carregar os dados da nuvem' : 'Usar os dados da nuvem'}</b>
          <small>Salvos em ${fmt(conflict.remoteAt)} · substitui o que está neste aparelho</small></button>
        <button type="button" class="acct-choice" data-acct="local" ${busy ? 'disabled' : ''}>
          <b>Manter os dados deste aparelho</b>
          <small>Envia para a nuvem · substitui a versão salva lá</small></button>${err}`;
      return;
    }

    body.innerHTML = `<div class="acct-row"><span class="acct-row__label">Conta</span><b>${esc(user.email)}</b></div>
      <div class="acct-row"><span class="acct-row__label">Status</span><b class="acct-status" data-status="${status}">${LABEL[status]}</b></div>
      <div class="acct-row"><span class="acct-row__label">Última sincronização</span><b>${meta.lastSyncAt ? fmt(meta.lastSyncAt) : '—'}</b></div>
      ${err}
      <div class="dlg__actions">
        <button type="button" class="btn btn--danger" data-acct="signout">Sair</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn--dark" data-acct="sync" ${busy ? 'disabled' : ''}>Sincronizar agora</button>
      </div>`;
  }

  function open() {
    render();
    const dlg = $('#accountDialog');
    if (!dlg.open) dlg.showModal();
    dlg.querySelector('input[type="email"]')?.focus();
  }

  function bindUI() {
    const dlg = $('#accountDialog');
    dlg.addEventListener('submit', (e) => {
      if (e.target.id !== 'acctForm') return;
      e.preventDefault();
      const input = e.target.elements.email;
      const email = input.value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        lastError = 'Digite um e-mail válido.'; render(); $('#acctForm input')?.focus();
        return;
      }
      sendLink(email);
    });
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-acct]');
      if (!b) return;
      const a = b.dataset.acct;
      if (a === 'reset') { sentTo = ''; lastError = ''; render(); $('#acctForm input')?.focus(); }
      else if (a === 'sync') syncNow({ manual: true });
      else if (a === 'signout') signOut();
      else if (a === 'cloud' || a === 'local') resolve(a);
    });
  }

  /* ---------- Inicialização ---------- */
  async function init() {
    bindUI();
    setStatus(status);
    if (!enabled) return;
    try {
      const createClient = cfg.createClient || (await import(SUPABASE_CDN)).createClient;
      sb = createClient(cfg.supabaseUrl, cfg.supabaseKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
      sb.auth.onAuthStateChange((event, session) => {
        const prev = user?.id;
        user = session?.user || null;
        if (user && user.id !== prev) {
          sentTo = '';
          setTimeout(() => syncNow(), 0);   // fora do callback (recomendação do Supabase)
        }
        if (!user) setStatus('idle');
        render();
      });
      const { data } = await sb.auth.getSession();
      if (!data.session) setStatus('idle');
    } catch (e) {
      lastError = 'Não foi possível carregar a sincronização. Verifique a internet e o js/config.js.';
      setStatus('error');
    }

    // Confere a nuvem ao voltar para a aba e a cada minuto
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
    setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60_000);
  }

  /* ---------- Funções do Supabase (ex.: ponte com o Notion) ---------- */
  function ready() { return Boolean(enabled && sb && user); }
  async function invoke(name, body) {
    const fail = (code, msg) => Object.assign(new Error(msg || code), { code });
    if (!enabled || !sb) throw fail('not_configured');
    if (!user) throw fail('not_logged');
    const { data, error } = await sb.functions.invoke(name, { body });
    if (error) {
      let info = null;
      try { info = await error.context?.json(); } catch { /* sem corpo */ }
      const status = error.context?.status;
      let code = info?.error;
      if (!code) code = error.name === 'FunctionsFetchError' ? 'network' : status === 404 ? 'function_missing' : 'function_error';
      throw fail(code, info?.message || error.message);
    }
    return data;
  }

  // Chama uma função que responde em NDJSON (uma linha JSON por evento) e repassa
  // cada linha para onEvent conforme chega — usado pelo assistente.
  async function stream(name, body, { onEvent, signal } = {}) {
    const fail = (code, msg) => Object.assign(new Error(msg || code), { code });
    if (!enabled || !sb) throw fail('not_configured');
    if (!user) throw fail('not_logged');
    const { data } = await sb.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) throw fail('not_logged');
    let res;
    try {
      res = await fetch(`${cfg.supabaseUrl.replace(/\/$/, '')}/functions/v1/${name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: cfg.supabaseKey },
        body: JSON.stringify(body),
        signal,
      });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw fail('network');
    }
    if (!res.ok) {
      const info = await res.json().catch(() => null);
      throw fail(info?.error || (res.status === 404 ? 'function_missing' : 'function_error'), info?.message);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    const emit = (line) => {
      let ev = null;
      try { ev = JSON.parse(line); } catch { return; } // linha inválida: ignora
      onEvent?.(ev);
    };
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line) emit(line);
      }
    }
    if (buf.trim()) emit(buf.trim());
  }

  window.MhytosSync = { changed, open, syncNow, invoke, stream, ready };
  init();
})();
