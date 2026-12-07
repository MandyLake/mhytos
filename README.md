# Mhytos

Painel pessoal de vida: agenda, tarefas por área e páginas de anotação — feito com HTML, CSS e JavaScript puro, sem dependências.

## O que tem

- **Agenda** em visão **Mês** (grade colorida com datas de marketing do Brasil) e **Semana** (lista com números grandes e linha do "agora").
- **Datas de marketing**: feriados, datas comerciais, de profissões, gastronomia e cultura — incluindo datas móveis (Carnaval, Páscoa, Dia das Mães, Black Friday…). Lista em [`js/dates.js`](js/dates.js).
- **Tarefas** por área: Trabalho, Faculdade, Freelas e Pessoal, com prazo e prioridade.
- **Páginas** estilo Notion: abas, ícone, blocos com menu `/` e atalhos de Markdown.
- **Assistente com o Claude** (opcional): conversa sobre a agenda e as tarefas.
- **Notion de verdade** (opcional): abra páginas do seu Notion como abas dentro do painel, em modo leitura, e copie para o Mhytos quando quiser editar.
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

## Integração com o Notion

Precisa da sincronização acima funcionando. O site nunca vê o token do Notion: ele fica guardado como *secret* numa função do Supabase, que só aceita chamadas da sua conta e só **lê** o Notion.

1. Em [notion.so/profile/integrations](https://www.notion.so/profile/integrations), crie uma **nova integração interna** chamada `Mhytos`, no seu workspace. Em **Capacidades**, deixe só **Ler conteúdo**. Copie o **token** (começa com `ntn_`) — não cole em lugar nenhum além do passo 4.
2. No Notion, em cada página que quiser ver no painel: **•••** (canto superior direito) → **Conexões** → **Mhytos**. As subpáginas entram junto.
3. No Supabase: **Edge Functions → Deploy a new function → Via Editor**. Nome: `notion`. Apague o código de exemplo, cole o conteúdo de [`supabase/functions/notion/index.ts`](supabase/functions/notion/index.ts) e clique em **Deploy**. Deixe a verificação de JWT ligada.
4. Em **Edge Functions → Secrets**, adicione:
   - `NOTION_TOKEN` = o token do passo 1
   - `ALLOWED_EMAILS` = o e-mail com que você entra no Mhytos (vários separados por vírgula)
5. No Mhytos: **Páginas → Notion → Abrir páginas do Notion**, busque e clique numa página.

⚠️ O token do Notion nunca vai em `js/config.js`, no GitHub ou em mensagens — só nos *secrets* do Supabase. Se vazar, gere outro na página da integração.

As páginas abertas ficam guardadas por 10 minutos para abrir rápido; o botão **Atualizar** busca de novo. **Copiar para o Mhytos** cria uma página editável com o conteúdo do Notion (a original não muda).

## Assistente (Claude)

Um painel de conversa (ícone de brilho na barra lateral ou tecla `A`) que responde sobre a agenda e as tarefas: o que vem pela frente, o que está atrasado, tempo livre, como organizar a semana. Por enquanto ele só consulta e sugere — não altera nada.

Precisa da sincronização funcionando. A chave da API fica guardada como *secret* numa função do Supabase; o site envia só a conversa e um retrato do painel (eventos de 7 dias atrás até 30 dias à frente, tarefas e datas de marketing do mês).

1. Crie uma conta no [Claude Console](https://platform.claude.com) (é separada da assinatura do claude.ai), coloque créditos em **Billing** e, se quiser, defina um limite de gasto.
2. Em **API Keys**, gere uma chave (começa com `sk-ant-`).
3. No Supabase: **Edge Functions → Deploy a new function → Via Editor**, nome `claude`, cole o conteúdo de [`supabase/functions/claude/index.ts`](supabase/functions/claude/index.ts) e publique.
4. Em **Edge Functions → Secrets**, adicione `ANTHROPIC_API_KEY` com a chave do passo 2. (`ALLOWED_EMAILS` já vale para esta função também.)

⚠️ A chave da API nunca vai em `js/config.js`, no GitHub ou em mensagens — só nos *secrets* do Supabase.

O modelo usado é o Claude Opus 5.5 com esforço baixo (respostas rápidas). A conversa fica salva só neste navegador; o botão de lápis começa uma nova.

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
