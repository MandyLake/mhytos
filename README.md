# Mhytos

Painel pessoal de vida: agenda, tarefas por área e páginas de anotação — feito com HTML, CSS e JavaScript puro, sem dependências.

## O que tem

- **Agenda** em visão **Mês** (grade colorida com datas de marketing do Brasil) e **Semana** (lista com números grandes e linha do "agora").
- **Datas de marketing**: feriados, datas comerciais, de profissões, gastronomia e cultura — incluindo datas móveis (Carnaval, Páscoa, Dia das Mães, Black Friday…). Lista em [`js/dates.js`](js/dates.js).
- **Tarefas** por área: Trabalho, Faculdade, Freelas e Pessoal, com prazo e prioridade.
- **Páginas** estilo Notion: abas, ícone, blocos com menu `/` e atalhos de Markdown.
- **Agendas externas** via importação de arquivo `.ics` (Google Agenda, Outlook, Apple).
- **Backup** em JSON para exportar e restaurar os dados.

## Onde ficam os dados

Tudo é salvo no `localStorage` do navegador em que você usa o painel. Sem a sincronização (abaixo), nada é enviado para servidor nenhum — use **Backup → Baixar backup** para guardar uma cópia ou trocar de computador.

## Sincronização entre aparelhos (opcional)

Com login, o Mhytos envia seus dados para um banco no **Supabase** e baixa nos outros aparelhos. Sem configurar, tudo continua funcionando só no navegador.

1. Crie uma conta em [supabase.com](https://supabase.com) e um **New project** (região: *South America (São Paulo)*).
2. No projeto, abra **SQL Editor → New query**, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
3. Em **Authentication → URL Configuration**:
   - **Site URL**: `https://mandylake.github.io/mhytos/`
   - **Redirect URLs**: adicione `https://mandylake.github.io/mhytos/` e `http://localhost:5173/`
4. Em **Project Settings → API Keys**, copie a **Project URL** e a chave **publishable** (ou *anon*) e coloque em [`js/config.js`](js/config.js).
   ⚠️ Nunca use a chave *secret* / *service_role* no site.
5. Publique, abra o Mhytos, clique no ícone de pessoa (canto inferior esquerdo) e entre com seu e-mail.
6. Depois de criar a sua conta: **Authentication → Sign In / Providers → desative "Allow new users to sign up"**, para ninguém mais criar conta no seu projeto.

Como funciona: cada alteração é enviada alguns segundos depois. Se a nuvem e o aparelho tiverem mudanças diferentes (ou no primeiro login em um aparelho novo), o Mhytos pergunta qual versão manter — nada é sobrescrito em silêncio. A tela aberta, o modo da agenda e as abas são preferências de cada aparelho e não são sincronizados.

## Rodar no computador

Com o Node instalado, na pasta do projeto:

```bash
node serve.js
```

E abra http://localhost:5173.

## Publicar

O projeto é estático, então pode ser publicado direto pelo **GitHub Pages** (Settings → Pages → Deploy from a branch → `main` / raiz).

## Atalhos

| Tecla | Ação |
| --- | --- |
| `1` `2` `3` | Agenda, Tarefas, Páginas |
| `M` / `S` | Agenda em Mês ou Semana |
| `N` / `E` / `P` | Nova tarefa, evento ou página |
| `T` | Voltar para hoje |
| `?` | Ver todos os atalhos |
