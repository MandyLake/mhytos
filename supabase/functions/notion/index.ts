// =========================================================
// Mhytos — ponte segura entre o painel e a API do Notion
// Supabase Edge Function "notion" (Deno)
//
// O token do Notion fica SÓ aqui, como secret (NOTION_TOKEN) — nunca no site.
// Só usuários logados no Mhytos (e, se definido, com e-mail em ALLOWED_EMAILS)
// conseguem chamar esta função. Ela apenas LÊ o Notion.
//
// Ações (POST JSON):
//   { action: "search", query?: string }  → páginas compartilhadas com a integração
//   { action: "page", id: string }        → dados da página + blocos simplificados
// =========================================================

const NOTION_VERSION = '2022-06-28';
const ALLOWED_ORIGINS = ['https://mandylake.github.io', 'http://localhost:5173'];
const MAX_BLOCKS = 600;   // limite de blocos por página (evita páginas gigantes)
const MAX_DEPTH = 3;      // níveis de blocos aninhados
const RECURSE = new Set([
  'paragraph', 'heading_1', 'heading_2', 'heading_3', 'bulleted_list_item', 'numbered_list_item',
  'to_do', 'toggle', 'quote', 'callout', 'column_list', 'column', 'synced_block', 'table',
]);

// deno-lint-ignore no-explicit-any
type Any = any;

class NotionError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });
}

async function notion(path: string, init: RequestInit = {}): Promise<Any> {
  const token = Deno.env.get('NOTION_TOKEN');
  if (!token) throw new NotionError(500, 'notion_not_configured', 'O secret NOTION_TOKEN não foi configurado.');
  const res = await fetch(`https://api.notion.com/v1${path}`, {
    ...init,
    headers: { 'Authorization': `Bearer ${token}`, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new NotionError(res.status, data.code ?? 'notion_error', data.message ?? `Erro ${res.status} no Notion`);
  return data;
}

/* ---------- Conversões para um formato simples ---------- */
const rich = (arr: Any[] = []) => arr.map((t) => ({
  text: t.plain_text ?? '',
  href: t.href ?? null,
  b: !!t.annotations?.bold,
  i: !!t.annotations?.italic,
  s: !!t.annotations?.strikethrough,
  u: !!t.annotations?.underline,
  c: !!t.annotations?.code,
}));
const plain = (arr: Any[] = []) => arr.map((t) => t.plain_text ?? '').join('');

function icon(i: Any) {
  if (!i) return null;
  if (i.type === 'emoji') return { emoji: i.emoji };
  if (i.type === 'external') return { url: i.external?.url };
  if (i.type === 'file') return { url: i.file?.url };
  if (i.type === 'custom_emoji') return { url: i.custom_emoji?.url };
  return null;
}
const fileUrl = (f: Any) => (f?.type === 'external' ? f.external?.url : f?.file?.url) ?? null;

function pageTitle(p: Any): string {
  const props = p.properties ?? {};
  for (const key of Object.keys(props)) if (props[key]?.type === 'title') return plain(props[key].title);
  return '';
}

function pageSummary(p: Any) {
  return {
    id: p.id,
    title: pageTitle(p) || 'Sem título',
    icon: icon(p.icon),
    url: p.url ?? null,
    edited: p.last_edited_time ?? null,
  };
}

function simplify(b: Any) {
  const t = b.type;
  const v = b[t] ?? {};
  const out: Any = { id: b.id, type: t };
  if (v.rich_text) out.rich = rich(v.rich_text);
  switch (t) {
    case 'to_do': out.checked = !!v.checked; break;
    case 'callout': out.icon = icon(v.icon); break;
    case 'code': out.language = v.language ?? ''; break;
    case 'image': case 'video': case 'file': case 'pdf': case 'audio':
      out.url = fileUrl(v); out.caption = rich(v.caption); break;
    case 'bookmark': case 'embed': case 'link_preview':
      out.url = v.url ?? null; out.caption = rich(v.caption); break;
    case 'child_page': case 'child_database': out.title = v.title ?? ''; break;
    case 'link_to_page': out.pageId = v.page_id ?? null; break;
    case 'equation': out.rich = [{ text: v.expression ?? '', c: true }]; break;
    case 'table': out.header = !!v.has_column_header; break;
    case 'table_row': out.cells = (v.cells ?? []).map((c: Any[]) => rich(c)); break;
  }
  return out;
}

async function children(id: string, depth: number, budget: { left: number; truncated: boolean }): Promise<Any[]> {
  const out: Any[] = [];
  let cursor: string | undefined;
  do {
    const r = await notion(`/blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`);
    for (const b of r.results ?? []) {
      if (budget.left <= 0) { budget.truncated = true; break; }
      budget.left -= 1;
      const s = simplify(b);
      if (b.has_children && depth < MAX_DEPTH && RECURSE.has(b.type)) s.children = await children(b.id, depth + 1, budget);
      out.push(s);
    }
    cursor = r.has_more && budget.left > 0 ? r.next_cursor : undefined;
    if (r.has_more && budget.left <= 0) budget.truncated = true;
  } while (cursor);
  return out;
}

/* ---------- Servidor ---------- */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405);

  // Quem está chamando? Precisa estar logado no Mhytos.
  const auth = req.headers.get('Authorization') ?? '';
  const apikey = req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const userRes = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, { headers: { Authorization: auth, apikey } });
  if (!userRes.ok) return json(req, { error: 'not_logged', message: 'Entre na sua conta do Mhytos.' }, 401);
  const user = await userRes.json();
  const allowed = (Deno.env.get('ALLOWED_EMAILS') ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && !allowed.includes(String(user.email ?? '').toLowerCase())) {
    return json(req, { error: 'forbidden', message: 'Esta conta não tem acesso ao Notion deste projeto.' }, 403);
  }

  try {
    const body = await req.json().catch(() => ({}));

    if (body.action === 'search') {
      const r = await notion('/search', {
        method: 'POST',
        body: JSON.stringify({
          query: String(body.query ?? '').slice(0, 100),
          filter: { property: 'object', value: 'page' },
          sort: { direction: 'descending', timestamp: 'last_edited_time' },
          page_size: 25,
        }),
      });
      return json(req, { results: (r.results ?? []).filter((p: Any) => !p.archived && !p.in_trash).map(pageSummary) });
    }

    if (body.action === 'page') {
      const id = String(body.id ?? '').replace(/[^a-f0-9-]/gi, '');
      if (!id) return json(req, { error: 'bad_request', message: 'Página inválida.' }, 400);
      const page = await notion(`/pages/${id}`);
      const budget = { left: MAX_BLOCKS, truncated: false };
      const blocks = await children(id, 1, budget);
      return json(req, { page: pageSummary(page), blocks, truncated: budget.truncated });
    }

    return json(req, { error: 'bad_request', message: 'Ação desconhecida.' }, 400);
  } catch (e) {
    if (e instanceof NotionError) {
      const status = e.status >= 400 && e.status < 600 ? e.status : 500;
      return json(req, { error: e.code, message: e.message }, status);
    }
    return json(req, { error: 'internal', message: String(e) }, 500);
  }
});
