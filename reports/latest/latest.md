# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `c157c374690e1e5f720ea15f88108ad2e963e8e7` · **Modo:** fast

> ⚠️ **Relatório incompleto.** A análise de **architecture** não produziu resultado neste run. O que segue abaixo cobre só 2 das 3 seções esperadas — ausência de finding numa área não avaliada não significa ausência de problema.

## Seções

| Seção | Risco |
|---|---|
| Domínio financeiro | medium |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF continua sem nenhuma referência persistida ao arquivo/lote de origem, então não há como rastreá-la de volta à importação depois que o import termina. |
| FIN-011 | 🟡 medium | finance | 30 | Quando o total do mês é zero ou negativo (ex.: estorno grande superando os débitos de outras naturezas), NaturezaSplitCalculator zera o pct de TODAS as naturezas mesmo que uma delas tenha gasto real diferente de zero — mesma classe de bug já corrigida em PortfolioService#allocation (pct nil em vez de 0.0 para base inválida). |
| FIN-005 | 🟡 medium | finance | 28 | BtgExtratoAdapter propaga o sinal de 'Movimentação R$' sob uma suposição documentada como não verificada contra nenhum débito real, e nenhum teste trava esse sinal — cálculo financeiro sem cobertura de borda. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends (klipper-web e quebec-web) seguem com dependências moderate/low desatualizadas — incluindo o próprio Nuxt — que o gate de CI aceita por design (só bloqueia high/critical), então o portão permanece verde sem que a dívida seja corrigida; o backend Rails está limpo (bundler-audit sem achados). |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula accounts_total/investments_cost com saldos de hoje, nunca filtrados pela data recebida. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a redenção do token de reset de senha — continua sem qualquer rate limiting, ao contrário de sign_in, sign_up e da criação do próprio reset, permitindo tentativas de força bruta contra o token sem limite de taxa por IP. |
| FIN-010 | 🟢 low | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em PortfolioService e ReimbursementCoverageCalculator para o mesmo caso de denominador inválido. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie não-httpOnly, e o ADR-2026-09-17-003 que deveria formalizar essa decisão arquitetural (aceitar o risco residual ou migrar para httpOnly) continua em 'proposed', sem decisão registrada. |
