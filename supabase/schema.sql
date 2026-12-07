-- =========================================================
-- Mhytos — banco de dados no Supabase
-- Rode este arquivo uma vez em: Supabase → SQL Editor → New query → Run
--
-- Cada usuário tem UMA linha com todo o estado do painel (tarefas,
-- eventos, páginas…) em JSON. As regras de segurança (RLS) garantem
-- que cada pessoa só lê e altera a própria linha.
-- =========================================================

create table if not exists public.mhytos_state (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.mhytos_state enable row level security;

-- Só usuários logados acessam a tabela pela API (visitantes anônimos, não);
-- as regras abaixo ainda limitam cada pessoa à própria linha.
revoke all on public.mhytos_state from anon;
grant select, insert, update, delete on public.mhytos_state to authenticated;
revoke truncate, references, trigger on public.mhytos_state from authenticated;

drop policy if exists "Ler os próprios dados" on public.mhytos_state;
create policy "Ler os próprios dados" on public.mhytos_state
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Criar os próprios dados" on public.mhytos_state;
create policy "Criar os próprios dados" on public.mhytos_state
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Atualizar os próprios dados" on public.mhytos_state;
create policy "Atualizar os próprios dados" on public.mhytos_state
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Apagar os próprios dados" on public.mhytos_state;
create policy "Apagar os próprios dados" on public.mhytos_state
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- A data de atualização é sempre a do servidor (evita relógios diferentes entre aparelhos)
create or replace function public.mhytos_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists mhytos_touch on public.mhytos_state;
create trigger mhytos_touch
  before insert or update on public.mhytos_state
  for each row execute function public.mhytos_touch();
