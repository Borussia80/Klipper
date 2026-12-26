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

**Não verificado em 22/12:** o host em `DATABASE_URL` no Render, cuja leitura não foi feita, e se o projeto Supabase ainda guarda dados. Não desativar a integração nem excluir dados antes dessas confirmações e de autorização. A decisão está nas etapas 2 e 4 do roadmap. Nada foi alterado.

**Atualização de 26/12/2026: provedor confirmado, Neon.** No deploy do #300, o `klipper-production` estava parado havia 13 horas e ligou às 01:15:45 UTC; o Puma iniciou às 01:15:52, em modo `production`. A versão do esquema no Neon é a da `main`, e não há Postgres no Render. A conclusão vem dessas evidências: o valor de `DATABASE_URL` não foi lido. Continua sem verificação se o projeto Supabase guarda dados.

## Relatórios e acervo de pesquisa

- [Baseline de domínio](../domain-research/01-baseline-klipper.md), [catálogo funcional](../domain-research/02-catalogo-funcionalidades.md) e [modelo de dados](../domain-research/04-modelo-dados.md): referência de pesquisa, conferir implementação.
- [Baseline UX](../ux-research/01-baseline-klipper.md), [Cashew](../ux-research/02-inventario-cashew.md), [ezBookkeeping](../ux-research/02-inventario-ezbookkeeping.md), [Sure](../ux-research/02-inventario-sure.md), [matriz de referências](../ux-research/03-matriz-referencias.md), [revisão alfa](../ux-research/08-revisao-ui-ux-alfa.md), [observação](../ux-research/09-observacao-ao-vivo.md), [matriz de avaliação](../ux-research/11-matriz-de-avaliacao.md): recortes históricos, não representam estado atual da UI.
- [Relatórios comparativos por app](../ux-research/relatorios/): Actual Budget, Cashew, ezBookkeeping, Finan Plus, Firefly III, Ghostfolio, Klipper, Kontto, Sure, Tally e Wealthfolio. Preservar fontes e limitações dos testes.
- [Mockup de design](../design/klipper_mockup.html), [resumo HTML](../klipper-resumo-design.html) e [resumo PDF](../klipper-resumo-design.pdf): artefatos conceituais históricos, não contratos da interface.
- [Alfa de 30/10](../alpha/02-referencia-2026-10-30.md): snapshot de referência.
- [Segurança 29/07](../security/audit-2026-07-29.md), [14/08](../security/audit-2026-08-14.md) e [constraints](../security/constraints_audit.md): evidências históricas; os snapshots congelados permanecem intactos. A instrução original de atualizar o roadmap Wealth OS foi substituída pela governança do roadmap único.
- [Clean-room v1](../specs/klipper_financial_cleanroom_spec_v1.md): parcialmente substituída pela [v2](../specs/klipper_financial_cleanroom_spec_v2.md); requisitos não alterados continuam normativos.

## Registro automatizado da auditoria

Os artefatos em [reports/](../../reports/) são mantidos pelo workflow em um único PR ([#287](https://github.com/Borussia80/Klipper/pull/287), branch `reports/auto`). **Única edição manual:** encerrar um achado em `reports/registry/findings.json`, com `status: resolved` e a evidência em `resolution`, feita nessa branch enquanto o PR estiver aberto. Se o analista reportar a causa de novo, o achado reabre e a evidência continua registrada.

### Reconciliação por causa-raiz (23/12/2026)

Conferência no código de `b659a5a`, por leitura e pelos testes existentes; nenhuma falha nova foi reproduzida em execução. Entraram os 61 achados do registro e as 60 chaves que só existiam em relatórios fechados sem integração (`em código`). Eles se reduzem a 47 causas. Dos 61: 25 confirmados, 16 resolvidos, 13 duplicados, 6 postergados e 1 refutado. Esta tabela é o retrato da conferência; a prioridade está no [roadmap](../../ROADMAP.md).

| Classe | Causa | Evidência ou destino | Achados |
|---|---|---|---|
| Confirmado | Rotas de autenticação sem limite de tentativas: refresh, uso do token de redefinição e `current_password` | Etapa 2. Só `sign_in`, `sign_up` e o pedido de redefinição estão no `rack_attack.rb`. | SEC-005, SEC-009 (dup. de SEC-005), SEC-012 (dup. de SEC-005), SEC-015 (dup. de SEC-005) |
| Confirmado | Dados pessoais e financeiros no log de parâmetros (`own_cpf_mask`, `amount`, `description`) | Etapa 2. | SEC-007, SEC-008 (dup. de SEC-007), SEC-014 (dup. de SEC-007), `own-cpf-mask-not-filtered-from-logs` |
| Confirmado | Backup de produção sem agendamento | Etapa 2, requisito da operação definitiva. | SEC-010, SEC-011 (dup. de SEC-010) |
| Confirmado | Lista de hosts permitidos aberta quando a variável falta | Etapa 2, baixo: o `render.yaml` define a variável e o bloqueio aparece nos logs de produção. | SEC-013, `rails-host-allowlist-fails-open-unset-env` |
| Confirmado | Redefinição de senha: tempo de resposta revela se o e-mail existe; token no caminho da URL | Etapa 2, baixo. | `password-reset-request-timing-enumeration`, `password-reset-token-in-url-path` |
| Confirmado | SPA não define `Referrer-Policy`, `nosniff` nem `Permissions-Policy` | Etapa 2, baixo. Conferir antes o que a Vercel já envia. | `spa-missing-hsts-referrer-policy-headers` |
| Confirmado | Agentes de auditoria com Bash e token de escrita | Etapa 2. | `full-report-agents-standing-write-github-token` |
| Confirmado | Autenticação da SPA sem teste direto: `login.vue`, `auth.global`, nonce do CSP | Etapa 2. | ARCH-017, ARCH-028, ARCH-029, ARCH-019 (dup. de ARCH-017), ARCH-023 (dup. de ARCH-017), `pages-missing-test-coverage` |
| Confirmado | `TransfersController`: conta ou transferência de outro usuário sem request spec | Etapa 2, no isolamento entre usuários. A criação já tem spec. | ARCH-016, `transfers-controller-no-request-spec` |
| Confirmado | Percentual sobre base zero ou negativa vira 0% em vez de "sem dado" | Etapa 3: `NaturezaSplitCalculator` e `BudgetEngine`. | FIN-010, FIN-011, `natureza-split-negative-total-zeroes-pct`, `natureza-split-pct-zero-on-negative-total` |
| Confirmado | Gasto líquido negativo no orçamento sem teste de borda | Etapa 3. | FIN-012 |
| Confirmado | Snapshot de patrimônio aceita data que só serve de rótulo | Etapa 3, com o ADR 008 proposto. | FIN-013 |
| Confirmado | Regra de sinal compra/venda repetida na validação de venda | Etapa 3. | ARCH-013 |
| Confirmado | Limiares de estouro do `BudgetCategoryCard` sem teste | Etapa 3. | ARCH-018, ARCH-025 (dup. de ARCH-018), ARCH-026 (dup. de ARCH-018), ARCH-033 (dup. de ARCH-018), `budget-category-card-overshoot-logic-untested`, `budget-reimbursement-cards-zero-coverage` |
| Confirmado | Fatura Itaú: linha de crédito (estorno ou pagamento) sem teste de sinal | Etapa 3. | `itau-fatura-credit-sign-flip-untested`, `itau-fatura-credit-sign-untested` |
| Confirmado | Importação: atribuição de membro por portador do cartão sem teste de página | Etapa 3. | `importar-cardholder-grouping-untested` |
| Confirmado | Extrato BTG: sinal de débito nunca visto em arquivo real | Etapa 9, na homologação privada. Um teste sintético não prova o formato do banco. | FIN-005 |
| Confirmado | Nuxt 3 e dependências transitivas desatualizadas | Etapa 4. | SEC-003, `npm-devdeps-known-cves-klipper-web`, `nuxt-core-moderate-cve-no-minor-fix`, `nuxt-core-pinned-3-21-accumulated-moderate-cves`, `nuxt-direct-dep-xss-advisory-no-minor-fix` |
| Confirmado | Token de acesso legível por JavaScript | Etapa 4, com o ADR 003 proposto. | SEC-006 |
| Confirmado | Código sem uso: `useCountUp`, `useChartTokens`, `pages/onboarding.vue`, cotações com `current_value`/`gain_loss`, `CategoryMergeService` e `@nuxt/image` do quebec-web | Etapa 5: propor remoção, não teste. As falhas do `ipx` foram corrigidas no #260. | ARCH-030, ARCH-021 (dup. de ARCH-030), ARCH-032 (dup. de ARCH-030), `category-merge-endpoint-missing`, `investment-gain-loss-ignores-signed-cost`, `onboarding-page-orphaned-after-firststeps`, `stock-quote-feature-not-integrated-in-frontend`, `quebec-web-unused-nuxt-image-ipx-exposed` |
| Confirmado | Modais: template e CSS de campo duplicados | Etapa 6. Inclui o select de `ModalNovaCategoria`, que usa `.fi-sel` sem ter a regra. | ARCH-008, ARCH-014, `categoria-modal-select-missing-scoped-css` |
| Confirmado | Interface sem teste direto: dois modais, `portadores.vue`, ciclo do Tab, `useModal` e `useToast` | Etapa 6. | ARCH-004, ARCH-005, ARCH-009, ARCH-011 |
| Confirmado | Aviso de reembolso mistura percentual do mês com alerta acumulado | Etapa 6, sem ampliar o fluxo recusado. | `dashboard-reimbursement-chip-conflates-monthly-pct-with-accumulated-alert`, `reimbursement-chip-monthly-vs-accumulated-alert-scale` |
| Confirmado | `BankIcon` não reconhece a instituição digitada só como "BB" | Etapa 6, cosmético. | ARCH-034 |
| Postergado | Uma consulta por orçamento na recorrência | Medir na etapa 4, com PERF-06/11/12. | ARCH-020 |
| Postergado | Projeção da dívida soma encargos ao saldo integral | Etapa 3: o teste reproduz uma fatura real, mas a regra K-10/K-11 parte do saldo financiado. Decidir contra a spec. | `debt-ranking-projected-balance-ignores-minimum-payment` |
| Postergado | Duplicação sem falha comprovada no backend | Só mexer se uma demanda já alterar o trecho. | ARCH-006, ARCH-015, `net-worth-action-inline-investment-grouping`, `net-worth-controller-bytype-aggregation-inline`, `reports-controller-inline-query-logic`, `reports-controller-year-month-params-duplicated`, `net-expense-d1-rule-duplicated-across-calculators`, `net-expense-formula-triplicated`, `month-window-generation-triplicated`, `users-controller-password-check-duplicated` |
| Postergado | Duplicação ou nome impreciso sem falha comprovada no frontend | Reavaliar na etapa 6 (UX-12). | `composable-async-state-duplication`, `investment-modal-form-logic-not-extracted`, `modal-name-editar-categoria-misleading`, `nav-items-duplicated-sidebar-mobilenav`, `page-sticky-header-markup-duplicated-across-pages` |
| Postergado | Higiene: avisos de lint, símbolo 422 obsoleto e `ReimbursementCoverageCard` sem teste | Sem efeito atual. O `v-html` só recebe ícones fixos do código. | ARCH-022, ARCH-027, ARCH-031 |
| Refutado | Filtro repetido em `transacoes.vue` | Intencional: oculta da lista o lançamento criado fora do recorte; coberto em `transacoes.test.ts` (#271). | ARCH-024 |
| Refutado | Edição de transferência aceitaria valor zero | `Transaction` exige valor maior que zero, `update!` propaga o erro e a conta não é editável ali. | `transfer-service-update-skips-validation` |
| Refutado | Verificações Ruby não reproduzíveis | Limite do ambiente do agente; `scan_ruby` é obrigatório na CI. | `bundler-audit-brakeman-unverifiable-in-checkout` |
| Resolvido | JWT inválido ou expirado sem teste | `jwt_service_spec.rb` e `authentication_spec.rb`. | ARCH-001, `auth-gate-decode-failure-no-request-spec` |
| Resolvido | Formulário de lançamento sem teste | `useLancamentoForm.test.ts`. | ARCH-002 |
| Resolvido | Patrimônio: fórmula duplicada, venda somando, conta inativa e saldo nunca informado | `NetWorthSnapshotService.compute` é a única fonte; `net_worth_snapshot_service_spec.rb` e `reports_spec.rb`; saldo inicial no #283 e #285. | ARCH-003, FIN-002, `account-balance-never-updated-by-import-or-ui`, `net-worth-snapshot-includes-inactive-accounts`, `networth-investments-cost-ignora-sinal-sell` |
| Resolvido | Cotações: ticker sem validação e erros sem teste | `stock_quote_service_spec.rb` e `quotes_spec.rb`. Sem limite próprio, mas a rota não tem uso (etapa 5). | ARCH-007, SEC-004, `quotes-ticker-unvalidated-input-no-rate-limit`, `quotes-ticker-unvalidated-outbound-url` |
| Resolvido | Comentário do `ModalStress` prometia cobertura inexistente | Comentário corrigido em `ModalStress.test.ts`. | ARCH-010 |
| Resolvido | Carregamento compartilhado nos relatórios | Pendências por chave em `useReports.ts` (`d6392ab`). | ARCH-012 |
| Resolvido | Percentual da renda: rótulo errado e "sem renda" como 0% | `0668dec`; `InstrumentReadout.test.ts` e `useDashboardKpis.test.ts`. | FIN-001, FIN-004 |
| Resolvido | Leitura de valores ambígua | `amount_parser_spec.rb`; `ModalNovaConta` usa `parseBRLAmount`. | FIN-003, `modal-nova-conta-naive-balance-parse` |
| Resolvido | Alocação e cobertura de reembolso nos casos de borda | `portfolio_service_spec.rb` e `reimbursement_coverage_calculator_spec.rb`. | FIN-007, FIN-009 |
| Resolvido | Origem do lançamento importado | #276: "Origem" no lançamento e "Importações anteriores". Os anteriores ao #276 aparecem sem lote. O agente ainda o reporta porque espera uma coluna nova. | FIN-008 |
| Resolvido | Fechamento da importação duplicado | #276: `import_batch` único e `uploadFile` removido. | `imports-controller-duplicated-validation-and-status-logic`, `imports-controller-status-computation-duplicated`, `imports-controller-status-logic-duplicated`, `use-import-composable-duplicated-request-boilerplate` |
| Resolvido | Estornos e total do orçamento | #283, com specs. | `orcamento-hero-double-counts-parent-child-budget`, `refund-category-natureza-breakdown-mismatch`, `refund-subtraction-untested-across-monthly-calculators` |
| Resolvido | Transferência própria não chegava à tela | Sugestão e confirmação em `importar.vue`; `importar.test.ts`. | `own-transfer-matcher-never-invoked`, `own-transfer-matcher-not-wired`, `own-transfer-suggestion-unconsumed-by-ui` |
| Resolvido | `quebec-web` com lockfile vulnerável | `package-lock.json` resolve Nuxt 3.21.11 e devtools 3.4.3. | SEC-001 |
| Resolvido | `/health` revelava o ambiente | `health_spec.rb`. | SEC-002 |

**Os 40 que estavam como "resolvidos" no #287** voltaram a "não visto" no #288, porque só tinham deixado de aparecer. Conferidos um a um, estão classificados acima.

**IDs históricos.** Os de setembro (C, A, M, B) e os do Wealth OS (SEC-01 a 25, OBS-1, FIN-1 a 3, UX-1 a 5) foram conferidos no código. Pendentes: A4 (é o PERF-06), A5 (etapa 9), M2 (é o SEC-006), M4 (só se medido), M5 (é o SEC-005), M6 (etapa 10), B1/B2 (etapa 2) e o restante de B3. SEC-21 segue refutado e SEC-23, revertido; os demais estão atendidos.

**ADRs que só existem em PRs de relatório.** Nenhum foi aceito. ARCH-008 e ARCH-014 têm duas propostas equivalentes ([#261](https://github.com/Borussia80/Klipper/pull/261/files) e [#274](https://github.com/Borussia80/Klipper/pull/274/files)), a avaliar na etapa 6. A de backup ([#266](https://github.com/Borussia80/Klipper/pull/266/files)) foi superada pela decisão da etapa 2. O [ADR 005](../adrs/proposed/ADR-2026-09-17-005.md) (FIN-008) ficou obsoleto com o #276.

**PRs de relatório anteriores ao #287.** Os 16 (#251, #257, #259, #261, #263, #266, #268, #270, #272, #274, #277, #279, #281, #284, #286 e #289) têm todos os achados e históricos no #287; só mudaram os IDs renumerados e a tendência recalculada. Além disso, apenas #261, #266 e #274 guardam algo exclusivo: os ADRs acima. O fechamento depende de aprovação e da integração do #287.

**Varredura de segurança.** O #264 é uma revisão estática de `c157c37`, sem achado reportável e sem execução. Não substitui os itens da etapa 2.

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
