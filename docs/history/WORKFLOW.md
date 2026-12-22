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

A reconciliação dos achados é uma demanda do roadmap; o catálogo não muda estados do registro.

## PRs abertos na referência da consolidação

Snapshot de 22/12/2026 após #273 e criação de #274: 18 PRs abertos (10 relatórios, 7 dependências, 1 evidência de segurança), não uma autorização para fechar ou integrar. Consultar o GitHub antes de agir.

| Tipo | PRs | Tratamento |
|---|---|---|
| Evidência de segurança | [#264](https://github.com/Borussia80/Klipper/pull/264) | Arquivo `docs/security/audit-2026-12-21.md` ainda não integrado. Scan estático: 0 achados reportáveis em `c157c374690e1e5f720ea15f88108ad2e963e8e7`; sem execução, validação dinâmica ou configuração de produção. |
| Relatórios automáticos | [#274](https://github.com/Borussia80/Klipper/pull/274), [#272](https://github.com/Borussia80/Klipper/pull/272), [#270](https://github.com/Borussia80/Klipper/pull/270), [#268](https://github.com/Borussia80/Klipper/pull/268), [#266](https://github.com/Borussia80/Klipper/pull/266), [#263](https://github.com/Borussia80/Klipper/pull/263), [#261](https://github.com/Borussia80/Klipper/pull/261), [#259](https://github.com/Borussia80/Klipper/pull/259), [#257](https://github.com/Borussia80/Klipper/pull/257), [#251](https://github.com/Borussia80/Klipper/pull/251) | Comparar commits e achados; preservar descobertas únicas antes de decidir fechamento. Não aplicar relatório antigo sobre código recente. |
| Dependências | [#250](https://github.com/Borussia80/Klipper/pull/250), [#249](https://github.com/Borussia80/Klipper/pull/249), [#244](https://github.com/Borussia80/Klipper/pull/244), [#242](https://github.com/Borussia80/Klipper/pull/242), [#214](https://github.com/Borussia80/Klipper/pull/214), [#212](https://github.com/Borussia80/Klipper/pull/212), [#210](https://github.com/Borussia80/Klipper/pull/210) | Reavaliar compatibilidade, relevância e sobreposição com migração Nuxt 4. |

Decisões anteriores: [#273](https://github.com/Borussia80/Klipper/pull/273) integrado em `2c3fb34` (privacidade da busca; aceite operacional dos logs pendente no roadmap); [#209](https://github.com/Borussia80/Klipper/pull/209) substituído pelo [#260](https://github.com/Borussia80/Klipper/pull/260); [#215](https://github.com/Borussia80/Klipper/pull/215) fechado sem merge. Não reabrir por automatismo. A regra de reconciliação, responsáveis e fechamento de relatórios está no roadmap único.

## Referências que continuam ativas

- [README](../../README.md), [contexto](../../CLAUDE.md), [processo](../../CLAUDE-process.md), [runbook](../operations/matriz-erros.md).
- [ADRs](../adrs/), [specs financeiras](../domain-research/03-specs/), [specs das jornadas](../ux-research/05-specs/), [escopo arquitetural](../architecture/domain-scope.md), [Kakebo](../KAKEBO.md). Propostas não são ADRs aceitos.
- [Tokens](../ux-research/04-design-tokens.md), [PI domínio](../domain-research/06-registro-pi.md), [PI UX](../ux-research/07-registro-pi.md) e [protocolo de proveniência/clean-room](../ux-research/12-protocolo-de-proveniencia-e-clean-room.md).
- [Operação segura](../alpha/01-operacao-segura.md), [acesso mobile](../alpha/03-acesso-mobile.md) e [instruções de fixtures PDF](../../apps/klipper-api/spec/fixtures/pdf/README.md).
