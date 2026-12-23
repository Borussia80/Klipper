# CLAUDE.md — Klipper · Contexto de Sessão
> Leia este arquivo PRIMEIRO. Carregue os complementares conforme a tarefa.

---

## IDENTIDADE

**Klipper** — Wealth Operating System pessoal de Roberto Milet.
Stack: **SPA/PWA Nuxt 3.21.11 (Vercel) + API Rails 8 (Render) + PostgreSQL (Neon, a confirmar na configuração de produção)**
O código não usa Supabase. Não desativar nem apagar nada dele sem confirmar o provedor e sem autorização.
Prod: PWA em Vercel · Repo: https://github.com/Borussia80/Klipper
Local: `/home/rmilet/Base/01-Projetos/11.01-Klipper`

### Estrutura do monorepo

```
apps/
  klipper-web/    ← Nuxt 3.21.11 (Vue 3, SPA, PWA) — frontend
  klipper-api/    ← Rails 8 (PostgreSQL, JWT) — backend
  quebec-web/     ← Nuxt 3.21 — landing page institucional
```

---

## DIREÇÃO VIGENTE

- **Método:** Ponytail Ultra em toda demanda (`CLAUDE-process.md`).
- **Ordem:** etapas 0 a 10 do `ROADMAP.md`. Não antecipar etapa sem autorização.
- **Preservar:** Rails, PostgreSQL, identidade visual e funcionalidades existentes.
- **Sem migração automática:** Nuxt 4, Vue 3 com Vite e consolidação de infraestrutura só após o ADR aprovado na etapa 4; a análise preliminar do frontend vem logo após a etapa 1. Capacitor é critério de avaliação, não tarefa.

---

## ARQUIVOS COMPLEMENTARES — carregue só o necessário

| Se a tarefa envolve… | Carregue |
|---|---|
| Qualquer mudança: método, testes e indicadores da entrega | `CLAUDE-process.md` |
| Planejamento, próxima tarefa ou estado de uma trilha | `ROADMAP.md` — única fonte de prioridades; specs/ADRs para requisitos |
| Backlogs anteriores, histórico de auditoria e PRs | `docs/history/WORKFLOW.md` — catálogo histórico, não fila |

---

## EXECUÇÃO LOCAL

Em produção, o front fala com a API pelo proxy `/api/**` da Vercel; veja
`docs/alpha/03-acesso-mobile.md`.

```bash
# Frontend (Nuxt 3.21.11, SPA)
cd apps/klipper-web
npm run dev          # localhost:3000
npm run test         # Vitest

# Backend (Rails 8) — requer o Postgres de teste no ar (ver abaixo)
cd apps/klipper-api
TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/klipper_test" \
  bundle exec rspec --format documentation
```

### Alfa local (uso real na própria máquina)

Portas: **front 3000, API 3001** (a API usa `-p 3001` no comando abaixo). O Docker está desabilitado; o banco do alfa é
um container Podman persistente, só em 127.0.0.1:

```bash
podman start klipper-pg-alpha        # 1ª vez: podman run -d --name klipper-pg-alpha -p 127.0.0.1:5433:5432 \
                                     #   -v klipper_alpha_db:/var/lib/postgresql/data \
                                     #   -e POSTGRES_HOST_AUTH_METHOD=trust docker.io/library/postgres:16
cd apps/klipper-api && DATABASE_URL=postgresql://postgres@127.0.0.1:5433/klipper_development \
  bin/rails db:create db:migrate && DATABASE_URL=... bin/rails server -b 127.0.0.1 -p 3001
cd apps/klipper-web && npm run dev   # http://localhost:3000, cria a conta em "Criar conta"
```

O Codex não alcança o Postgres (sandbox): quem roda `rspec` é o Claude.

### Postgres de teste — Podman, não Docker

O daemon do Docker está **desabilitado** nesta máquina: `docker compose` falha.
O banco de teste roda como container Podman já criado (`postgres:16`, porta 5432):

```bash
podman start klipper-pg-test
```

Se o container não existir:

```bash
podman run -d --name klipper-pg-test -p 5432:5432 \
  -e POSTGRES_PASSWORD=postgres postgres:16
```

Em checkout limpo, rode `npx nuxt prepare` em `apps/klipper-web` antes do Vitest.

---

## REGRA DE OURO DO AGENTE

Matemática ancora. Narrativa sem evidência não altera decisão.
Código sem teste não entra. Não existe "adicionar teste depois".

## FLUXO DE PRS — UMA DEMANDA POR VEZ

Conclua o PR da demanda atual antes de iniciar a próxima: aguarde o CI e a revisão,
resolva as pendências, integre após a revisão e aprovação necessárias e confirme o CI
da `main`. Só então abra outra branch ou PR para a próxima demanda. Não acumule PRs
em paralelo; isso reduz conflitos e mantém o estado de cada entrega verificável.
