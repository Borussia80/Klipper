# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `1f465f4972b85211fb54d0c3906ddd9dab842058` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | high |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-011 | 🟠 high | architecture | 112 | Sem mudança desde a última auditoria: useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem teste direto, só exercitados incidentalmente via mocks em testes de componentes. |
| ARCH-004 | 🟡 medium | architecture | 72 | Sem mudança desde a última auditoria: ModalNovoMembro e ModalEditarReembolso continuam sendo os dois únicos modais financeiros sem nenhum teste de montagem, dos quatro originalmente identificados. |
| ARCH-009 | 🟡 medium | architecture | 56 | Sem mudança desde a última auditoria: o composable de focus trap compartilhado por todos os modais do app continua sem nenhuma cobertura de teste direta. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| FIN-011 | 🔴 critical | finance | 30 | Quando o total do mês é zero ou negativo (ex.: um estorno grande superando os débitos de outras naturezas), NaturezaSplitCalculator zera o pct de TODAS as naturezas mesmo que uma delas tenha gasto real diferente de zero — a mesma classe de bug que FIN-007 já corrigiu em PortfolioService#allocation, aqui ainda sem correção. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal de 'Movimentação R$' sob uma suposição explicitamente não verificada contra nenhum débito real, e nenhum teste trava esse sinal, violando a regra do projeto de que cálculo financeiro sem teste de borda é crítico. |
| ARCH-005 | 🟡 medium | architecture | 24 | Sem mudança desde a última auditoria: portadores.vue continua sendo a única das quatro páginas centrais do Wealth OS sem teste de página dedicado. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | Sem mudança desde a última auditoria: a lógica de sinal buy/sell continua com uma terceira reimplementação fora do teste de paridade existente, podendo divergir silenciosamente da fonte de verdade usada em signed_cost. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas (Nuxt incluso, dependência direta de produção), e o gate de CI aceita isso por desenho, então a dívida não aparece como vermelho em nenhum lugar. |
| ARCH-016 | 🟢 low | architecture | 12 | useCountUp, usado para animar números de KPI em várias páginas, não tem nenhum teste direto cobrindo o cálculo de easing ou o fallback do valor inicial — risco só cosmético (não afeta o valor final exibido), mas é lógica não testada em um composable compartilhado. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | Sem mudança desde a última auditoria: ModalNovoLancamento e ModalEditarLancamento continuam compartilhando a lógica via useLancamentoForm mas duplicando template e <style scoped> quase integralmente. |
| FIN-012 | 🟡 medium | finance | 9.6 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante sem documentação nem proteção contra regressão. |
| ARCH-014 | 🟡 medium | architecture | 9 | Sem mudança desde a última auditoria: o padrão visual de campo continua reimplementado em CSS scoped duplicado em pelo menos sete modais de entidade, exigindo réplica manual a cada ajuste visual. |
| ARCH-015 | 🟢 low | architecture | 6 | Sem mudança desde a última auditoria: a regra 'occurred_on não pode ser futuro' continua duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado. |
| FIN-013 | 🟡 medium | finance | 6 | RecordNetWorthSnapshotsJob e NetWorthSnapshotService.call continuam aceitando um parâmetro at: arbitrário que a implementação não usa para calcular saldos históricos, só para rotular o snapshot — uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com saldos de hoje. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a única rota de autenticação pública que aceita um token sem exigir sessão prévia — continua sem qualquer rate limiting, ao contrário de sign_in, sign_up e da criação do reset. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em outros dois calculators financeiros para a mesma situação de denominador inválido (amount_limit <= 0). |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie não-httpOnly, e o ADR que deveria formalizar essa decisão (aceitar o risco ou migrar para cookie httpOnly + CSRF) segue em proposed; a mitigação de defesa em profundidade (CSP com nonce) já existe no código, mas a decisão arquitetural em si não foi tomada. |
