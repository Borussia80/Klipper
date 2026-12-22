# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `0b9d26a84710ae367e21e3a51fc1d57f2a0ba173` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | high |
| Segurança | low |

## Possible Regressions

- **FIN-013** — medium → high: apps/klipper-api/app/services/net_worth_snapshot_service.rb:24-37 — #call(user, at: Date.current) passa @at só para escolher year/month da chave do snapshot (find_or_initialize_by(year: @at.year, month: @at.month)); self.compute(@user) sempre usa accounts.active.filter_map(&:current_balance) e investments.sum(...) de hoje, sem filtrar por @at. spec/services/net_worth_snapshot_service_spec.rb não tem nenhum teste chamando .call(user, at: <data passada>).

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — sem mudança desde a última auditoria. |
| ARCH-004 | 🟡 medium | architecture | 72 | De quatro modais financeiros sem cobertura identificados originalmente, ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste de montagem — sem mudança desde a última auditoria. |
| ARCH-009 | 🟡 medium | architecture | 45 | O composable de focus trap avançou parcialmente desde a última auditoria: Escape e restauração de foco já são testados via BaseModal.test.ts, mas o próprio ciclo de Tab/Shift+Tab no limite da lista focável — a parte que de fato prende o foco dentro do modal — continua sem cobertura. |
| FIN-010 | 🟡 medium | finance | 30 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em PortfolioService e ReimbursementCoverageCalculator para a mesma situação de denominador inválido; dado legado ou edição direta na base ainda produz um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| FIN-013 | 🟠 high | finance | 28 | NetWorthSnapshotService.call aceita um parâmetro at: que promete 'patrimônio na data X', mas #compute sempre usa saldos/posições de hoje, então uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados do dia da chamada. |
| ARCH-005 | 🟡 medium | architecture | 24 | De quatro páginas centrais do Wealth OS sem teste de página identificadas originalmente, só portadores.vue continua sem cobertura — sem mudança desde a última auditoria. |
| FIN-008 | 🟡 medium | finance | 24 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao arquivo/lote de origem depois que o import termina, quebrando o requisito de rastreabilidade da seção financeira. |
| FIN-012 | 🟢 low | finance | 24 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql — sem mudança desde a última auditoria. |
| FIN-011 | 🟡 medium | finance | 20 | Quando o total do mês é zero ou negativo (ex.: um estorno grande superando os débitos de outras naturezas), NaturezaSplitCalculator zera o pct de TODAS as naturezas mesmo que uma delas tenha gasto real diferente de zero, repetindo a mesma classe de bug que FIN-007 já corrigiu em PortfolioService#allocation. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas — incluindo o próprio Nuxt, dependência direta de produção — que o gate de CI aceita por design (só bloqueia high/critical), então o portão fica verde sem que a dívida seja corrigida. |
| ARCH-016 | 🟡 medium | architecture | 12 | O predicado de filtro de transacoes.vue (mês/tipo/conta/situação) está implementado duas vezes — uma para montar a query enviada ao servidor, outra redundante no computed client-side que decide o que aparece na tela — e a suíte de teste do UX-09 só cobre a primeira, deixando a segunda, e uma eventual divergência entre as duas, sem verificação. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e o CSS scoped continuam duplicados quase byte a byte entre os dois arquivos — sem mudança desde a última auditoria. |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo (label, wrapper, mensagem de erro) continua reimplementado em CSS scoped duplicado em múltiplos modais de entidade fora do par de lançamento — sem mudança desde a última auditoria. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' continua duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado — sem mudança desde a última auditoria. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a redenção do token de reset de senha — continua sem qualquer rate limiting, ao contrário de sign_in, sign_up e da criação do próprio reset. |
| FIN-005 | 🟡 medium | finance | 4 | BtgExtratoAdapter propaga o sinal de 'Movimentação R$' sob uma suposição documentada como não verificada contra nenhum débito real, e nenhum teste trava esse sinal — violação direta da regra de cálculo financeiro sem cobertura de borda, com risco de inflar o patrimônio se o sinal estiver invertido para débitos. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie não-httpOnly, e o ADR-2026-09-17-003 que deveria formalizar essa decisão arquitetural segue em `proposed`, sem resolução. |
