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

Tudo é salvo no `localStorage` do navegador em que você usa o painel. Nada é enviado para servidor nenhum — por isso, use **Backup → Baixar backup** para guardar uma cópia ou trocar de computador.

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
