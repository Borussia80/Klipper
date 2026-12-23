# Histórico do workflow — Klipper

Catálogo de proveniência e backlogs substituídos. **Não é um roadmap nem uma fila executável.** A única ordem de execução está no [ROADMAP.md](../../ROADMAP.md). A referência da consolidação é 22/12/2026, `main` `2c3fb34`. Os documentos existentes foram preservados nos caminhos originais para manter links e histórico Git.

## Backlogs e planos anteriores

| Fonte | IDs / cobertura histórica | Tratamento |
|---|---|---|
| [Roadmap anterior (snapshot Git)](https://github.com/Borussia80/Klipper/blob/a65a013ec5d4b81608e5a161032677ebead3f892/ROADMAP.md) | UX etapas 0–5, D0–D8, C-4/C-17, alfa, dívida; CI, MCP e backup de novembro | Substituído pelo roadmap vigente; snapshot preservado integralmente. |
| [Wealth OS](../../ROADMAP_KLIPPER_WEALTH_OS.md) | OBS-1, FIN-1–3, UX-1–5, SEC-01–25; lacunas 1, 1.5, 2–7; UX-R1–7, UR-1–7 e seção de bugs | Backlog histórico. SEC-21 refutado e SEC-23 revertido segundo a fonte; demais estados requerem reconciliação. |
| [Plano de setembro](../../PLANO_EXECUCAO_KLIPPER_2026-09-14.md) | C1–C3, A1–A6, M1–M6, B1–B3 | Achados históricos, não assumir estado atual. |
| [Redesign](../design/ROADMAP_REDESIGN_KLIPPER.md) | Direção náutica e fases originais | Histórico visual, não fila. |
| [Plano de domínio](../domain-research/05-plano-implementacao.md) | D0–D8, módulo P/P0 e specs 01–22 | Cronograma substituído; ordem financeira, decisões aprovadas e critérios ainda normativos. |
| [Plano UX](../ux-research/06-plano-implementacao.md) | Etapas 0–5, fatias 1–7 | Cronograma substituído; preservar critérios e dependências específicas. |
| [Fila de pesquisa Codex](../ux-research/13-tarefas-codex-por-app.md) | UXR e ciclos comparativos A/B/C | Encerrada como fila independente; retenção histórica. |
| [Relatório de implementação UX](../ux-research/10-relatorio-de-implementacao.md) | Propostas de padrões e fatias | Histórico; não comprova código integrado. |
| Auditoria UX/UI e performance de 20/12/2026 | UX-01–16 e PERF-01–14 | 30 IDs preservados no roadmap vigente; 22 integrados na referência. |

Os IDs acima conservam o namespace original (ex.: SEC-01 histórico não é SEC-001 do registro automatizado). Ao revalidar um achado, registrar ID de origem, relação com demanda vigente, evidência e destino: integrado, duplicado, refutado, postergado ou a verificar.

## Sequência de execução substituída em 22/12/2026

Roadmap anterior preservado no [snapshot `513f1e7`](https://github.com/Borussia80/Klipper/blob/513f1e7bed63abccf72ec4ccf79d5657121d13be/ROADMAP.md). Motivo: após a recuperação da CI no #278, Roberto priorizou segurança, dados e domínio antes de interface e migração. A migração para Nuxt 4 deixou de ser automática.

| Ordem anterior | Destino na sequência vigente |
|---|---|
| 1 — Consolidação documental ([#275](https://github.com/Borussia80/Klipper/pull/275)) | Concluída em `4776e88`. |
| 2 — UX-10 ([#276](https://github.com/Borussia80/Klipper/pull/276)) | Concluída em `e006252`: lote no `AuditLog` (origem, conta, resultado, lançamentos), sem migração; atende FIN-008. Desfazer lote e o modelo `import_batch` (spec 06, I-8a a I-12) seguem em D5. |
| 3 — PR 10: UX-12, UX-16, PERF-10 | UX-12 e UX-16 na etapa 6; PERF-10 medido na 4 e otimizado na 7, se comprovado. |
| 4 — Documentação e design system | Design system na etapa 6; documentação e README na 8. |
| 5 — Migração Nuxt 4 | Substituída pela comparação da etapa 4, com análise preliminar logo após a 1, e execução na 5. #215 foi encerrado sem merge; #212 é proposta separada do institucional. |
| 6 — Jornada integrada e operação segura | Isolamento, backup e restauração na etapa 2 (backup como requisito para a operação definitiva); jornada na 9. |
| 7 — Evolução financeira e de produto | Verificação do existente na etapa 3; evolução na 10. |
| Medições PERF-06/11/12/14 | Etapa 4; otimização na 7. |
| Reconciliação dos achados automáticos | Etapa 1. |

## Supabase Preview

Investigado em 22/12/2026, só com leitura e sem consultar dados ou credenciais. **Conclusão: forte indicação de que a produção usa Neon e de que esta integração é legada.** Falta confirmar o provedor na configuração de produção.

| Evidência | O que mostra |
|---|---|
| Neon | O projeto `klipper-production` ativou às 01:49:51 UTC de 23/12, junto com a subida da API no deploy do #278 (Puma às 01:49:56), que executa `db:prepare`. |
| Render e Vercel | Nenhum Postgres no Render; no projeto web da Vercel, a única variável é o endereço da API. |
| Código | Nenhuma referência a Supabase na `main`, salvo uma menção histórica em `klipper-resumo-design.html`. |
| Origem | Usado pela stack anterior (`supabase-js`, FastAPI, Streamlit); documentação removida em `e7f1c3f`, de 15/09/2026. |
| Check | Vem do aplicativo Supabase no GitHub, não da CI. Passou até `e006252` e falhou em `513f1e7` por conexão recusada ao banco do Supabase. A causa da recusa não foi determinada. |

**Não verificado:** o host em `DATABASE_URL` no Render, cuja leitura não foi feita, e se o projeto Supabase ainda guarda dados. Não desativar a integração nem excluir dados antes dessas confirmações e de autorização. A decisão está nas etapas 2 e 4 do roadmap. Nada foi alterado.

## Relatórios e acervo de pesquisa

- [Baseline de domínio](../domain-research/01-baseline-klipper.md), [catálogo funcional](../domain-research/02-catalogo-funcionalidades.md) e [modelo de dados](../domain-research/04-modelo-dados.md): referência de pesquisa, conferir implementação.
- [Baseline UX](../ux-research/01-baseline-klipper.md), [Cashew](../ux-research/02-inventario-cashew.md), [ezBookkeeping](../ux-research/02-inventario-ezbookkeeping.md), [Sure](../ux-research/02-inventario-sure.md), [matriz de referências](../ux-research/03-matriz-referencias.md), [revisão alfa](../ux-research/08-revisao-ui-ux-alfa.md), [observação](../ux-research/09-observacao-ao-vivo.md), [matriz de avaliação](../ux-research/11-matriz-de-avaliacao.md): recortes históricos, não representam estado atual da UI.
- [Relatórios comparativos por app](../ux-research/relatorios/): Actual Budget, Cashew, ezBookkeeping, Finan Plus, Firefly III, Ghostfolio, Klipper, Kontto, Sure, Tally e Wealthfolio. Preservar fontes e limitações dos testes.
- [Mockup de design](../design/klipper_mockup.html), [resumo HTML](../klipper-resumo-design.html) e [resumo PDF](../klipper-resumo-design.pdf): artefatos conceituais históricos, não contratos da interface.
- [Alfa de 30/10](../alpha/02-referencia-2026-10-30.md): snapshot de referência.
- [Segurança 29/07](../security/audit-2026-07-29.md), [14/08](../security/audit-2026-08-14.md) e [constraints](../security/constraints_audit.md): evidências históricas; os snapshots congelados permanecem intactos. A instrução original de atualizar o roadmap Wealth OS foi substituída pela governança do roadmap único.
- [Clean-room v1](../specs/klipper_financial_cleanroom_spec_v1.md): parcialmente substituída pela [v2](../specs/klipper_financial_cleanroom_spec_v2.md); requisitos não alterados continuam normativos.

## Registro automatizado da auditoria

Os artefatos em [reports/](../../reports/) são mantidos pelo workflow, **não editados manualmente**: [findings](../../reports/registry/findings.json), [histórico](../../reports/registry/history.json), [métricas](../../reports/registry/metrics.json), [snapshots](../../reports/history/), [último relatório publicado](../../reports/latest/latest.md) e [registro de dívida](../../reports/debt-register.md). O relatório integrado mais recente é de novembro de 2026; a tabela abaixo é um [snapshot do registro em 2c3fb34](https://github.com/Borussia80/Klipper/blob/2c3fb345121e68279cf563bb28f98712fa723da2/reports/registry/findings.json), não uma lista a manter manualmente. Não interpretar o status histórico como verificação do código em dezembro.

| Último status registrado | IDs |
|---|---|
| `not_seen_last_run` (1) | FIN-004 |
| `open` (18) | FIN-001, ARCH-004, SEC-003, ARCH-005, ARCH-008, SEC-005, ARCH-009, FIN-005, SEC-006, FIN-008, ARCH-011, ARCH-013, ARCH-014, ARCH-015, FIN-010, FIN-011, FIN-012, FIN-013 |
| `resolved` (14) | ARCH-001, FIN-002, SEC-001, ARCH-002, SEC-002, FIN-003, ARCH-003, ARCH-006, ARCH-007, SEC-004, ARCH-010, FIN-007, FIN-009, ARCH-012 |

### Achados exclusivos dos relatórios não integrados (22/12/2026)

Comparação do registro dos 10 PRs automáticos com o de `main` pela chave natural. Os IDs **colidem** (`SEC-007` e `ARCH-016` nomeiam achados diferentes em cada PR); use a causa. Nenhum PR foi fechado. #263 e #272 não têm achado nem ADR exclusivo.

| Causa | Origem (commit) | Conferência no código |
|---|---|---|
| Dados pessoais e financeiros (`own_cpf_mask`, `amount`, `description`) sem filtro no log de parâmetros | #257 SEC-007 (`58266c3`), #259 SEC-007 (`53adb0b`) | Procede. #276 filtra só `rows` da importação; o restante está em aberto. |
| Troca de senha/e-mail e exclusão de conta sem limite de tentativas de `current_password` | #268 SEC-008 (`3b84e6f`) | Procede: fora do `rack_attack.rb`. |
| `auth/refresh` sem limite por IP | #261 SEC-007 (`86755a8`) | Procede: fora do `rack_attack.rb`. |
| Backup de produção sem agendamento verificável | #266 SEC-007 (`51a5d06`, com ADR próprio), #268 SEC-007 | Já em "Operação segura" no roadmap. |
| Uma consulta por orçamento na recorrência (`BudgetEngine`) | #259 ARCH-018 | A medir, com PERF-06/11/12. |
| `BudgetCategoryCard`: limiares de estouro sem teste | #259 ARCH-016, #274 ARCH-016 (`2c3fb34`) | A verificar. |
| `login.vue` sem teste de página | #257 ARCH-016, #259 ARCH-017, #268 ARCH-016 | A verificar. |
| `TransfersController`: caminhos de erro sem request spec | #251 ARCH-016 (`3a615fb`) | A verificar. |
| `useCountUp` e `ReimbursementCoverageCard` sem teste | #259 ARCH-019, ARCH-020 | A verificar; baixo impacto. |
| Predicado de filtro repetido em `transacoes.vue` | #270 ARCH-016 (`0b9d26a`) | Intencional: oculta da lista local o lançamento criado fora do recorte; coberto por teste no #271. |

ADRs só nesses PRs: ARCH-008 e ARCH-014 (#261 e #274, propostas equivalentes) e backup (#266). O ADR proposto [005](../adrs/proposed/ADR-2026-09-17-005.md) (FIN-008) previa coluna nova em `transactions`; o #276 atendeu ao objetivo sem migração.

Relatórios posteriores a esta comparação, ainda não analisados: [#277](https://github.com/Borussia80/Klipper/pull/277) e [#279](https://github.com/Borussia80/Klipper/pull/279), este gerado sobre `513f1e7`.

A reconciliação dos achados é a etapa 1 do roadmap; o catálogo não muda estados do registro.

## PRs abertos na referência da consolidação

Snapshot de 22/12/2026 após #273 e criação de #274: 18 PRs abertos (10 relatórios, 7 dependências, 1 evidência de segurança), não uma autorização para fechar ou integrar. Consultar o GitHub antes de agir.

| Tipo | PRs | Tratamento |
|---|---|---|
| Evidência de segurança | [#264](https://github.com/Borussia80/Klipper/pull/264) | Arquivo `docs/security/audit-2026-12-21.md` ainda não integrado. Scan estático: 0 achados reportáveis em `c157c374690e1e5f720ea15f88108ad2e963e8e7`; sem execução, validação dinâmica ou configuração de produção. |
| Relatórios automáticos | [#274](https://github.com/Borussia80/Klipper/pull/274), [#272](https://github.com/Borussia80/Klipper/pull/272), [#270](https://github.com/Borussia80/Klipper/pull/270), [#268](https://github.com/Borussia80/Klipper/pull/268), [#266](https://github.com/Borussia80/Klipper/pull/266), [#263](https://github.com/Borussia80/Klipper/pull/263), [#261](https://github.com/Borussia80/Klipper/pull/261), [#259](https://github.com/Borussia80/Klipper/pull/259), [#257](https://github.com/Borussia80/Klipper/pull/257), [#251](https://github.com/Borussia80/Klipper/pull/251) | Comparar commits e achados; preservar descobertas únicas antes de decidir fechamento. Não aplicar relatório antigo sobre código recente. |
| Dependências | [#250](https://github.com/Borussia80/Klipper/pull/250), [#249](https://github.com/Borussia80/Klipper/pull/249), [#244](https://github.com/Borussia80/Klipper/pull/244), [#242](https://github.com/Borussia80/Klipper/pull/242), [#214](https://github.com/Borussia80/Klipper/pull/214), [#212](https://github.com/Borussia80/Klipper/pull/212), [#210](https://github.com/Borussia80/Klipper/pull/210) | Reavaliar compatibilidade e relevância: #250, #249 e #244 na etapa 2; #242, #214, #212 e #210 conforme a decisão de frontend da etapa 4. |

Decisões anteriores: [#278](https://github.com/Borussia80/Klipper/pull/278) integrado em `513f1e7` (`pdf-reader` 2.17.0 e `domutils` 4.1.2; homologação com PDFs reais pendente no roadmap); [#273](https://github.com/Borussia80/Klipper/pull/273) integrado em `2c3fb34` (privacidade da busca; aceite operacional dos logs pendente no roadmap); [#209](https://github.com/Borussia80/Klipper/pull/209) substituído pelo [#260](https://github.com/Borussia80/Klipper/pull/260); [#215](https://github.com/Borussia80/Klipper/pull/215) fechado sem merge. Não reabrir por automatismo. A regra de reconciliação, responsáveis e fechamento de relatórios está no roadmap único.

## Referências que continuam ativas

- [README](../../README.md), [contexto](../../CLAUDE.md), [processo](../../CLAUDE-process.md), [runbook](../operations/matriz-erros.md).
- [ADRs](../adrs/), [specs financeiras](../domain-research/03-specs/), [specs das jornadas](../ux-research/05-specs/), [escopo arquitetural](../architecture/domain-scope.md), [Kakebo](../KAKEBO.md). Propostas não são ADRs aceitos.
- [Tokens](../ux-research/04-design-tokens.md), [PI domínio](../domain-research/06-registro-pi.md), [PI UX](../ux-research/07-registro-pi.md) e [protocolo de proveniência/clean-room](../ux-research/12-protocolo-de-proveniencia-e-clean-room.md).
- [Operação segura](../alpha/01-operacao-segura.md), [acesso mobile](../alpha/03-acesso-mobile.md) e [instruções de fixtures PDF](../../apps/klipper-api/spec/fixtures/pdf/README.md).
