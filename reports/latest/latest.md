# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `683d9286779d99c5f2deaabc31f920d2013e098d` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | critical |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto; open()/close()/reset de payload e auto-dismiss via setTimeout só são exercitados incidentalmente via mocks em testes de componentes — sem mudança desde a última auditoria. |
| ARCH-004 | 🟡 medium | architecture | 72 | De quatro modais financeiros sem cobertura identificados originalmente, dois (ModalNovaConta, ModalEditarCartao) já têm teste de montagem; ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste — sem mudança desde a última auditoria. |
| ARCH-009 | 🟡 medium | architecture | 60 | O ciclo de Tab/Shift+Tab no limite da lista focável (useFocusTrap.ts) permanece sem cobertura; a auditoria anterior cobria também Escape e restauração de foco como lacunas, mas BaseModal.test.ts passou a testar esses dois casos nesta revisão — o residual é só o wrap-around de Tab. |
| ARCH-016 | 🟢 low | architecture | 54 | Todas as respostas de erro 422 da API usam o símbolo de status `:unprocessable_entity`, que o próprio Rack já marca como deprecated em favor de `:unprocessable_content` — uma futura atualização de Rack/Rails quebra silenciosamente o status code de todas essas respostas se não for migrado antes. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| FIN-011 | 🔴 critical | finance | 30 | Quando o total do mês é negativo (estorno maior que os débitos de outras naturezas), NaturezaSplitCalculator zera o pct de TODAS as naturezas mesmo que uma delas tenha gasto real diferente de zero, repetindo sem correção a mesma classe de bug que FIN-007 já corrigiu em PortfolioService#allocation. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal de 'Movimentação R$' para o patrimônio (saldo de conta de investimento) sob uma suposição que o próprio código admite nunca ter sido verificada contra um débito real, e nenhum teste trava esse sinal — violação direta da regra de cálculo financeiro sem cobertura de caso real/borda. |
| ARCH-005 | 🟡 medium | architecture | 24 | De quatro páginas centrais do Wealth OS sem teste de página identificadas originalmente, três (dashboard, contas, orçamento) já foram corrigidas; só portadores.vue continua sem teste de página — sem mudança desde a última auditoria. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell (documentada no próprio arquivo como causa do bug real FIN-002 quando duplicada) continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql — uma mudança na regra de sinal pode divergir silenciosamente na validação de venda sem que esse teste acuse. Sem mudança desde a última auditoria. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas (nuxt incluso), sem bloquear o CI por desenho do gate (só high/critical). |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento continuam duplicando template de apresentação e CSS scoped quase inteiro, apesar de já compartilharem a lógica de formulário via useLancamentoForm — sem mudança desde a última auditoria. |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo (label, wrapper, mensagem de erro) é reimplementado em CSS scoped duplicado em múltiplos modais de entidade fora do par de lançamento, então qualquer ajuste visual precisa ser replicado manualmente em cada arquivo e tende a divergir — sem mudança desde a última auditoria. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado — sem mudança desde a última auditoria. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje; o único agendamento existente não aciona o risco, mas uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | A redenção do token de reset de senha (PATCH /api/v1/password_resets/:token) continua sem qualquer rate limiting, ao contrário de sign_in/sign_up/criação do reset. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em outros dois calculators financeiros para a mesma situação de denominador inválido; a validação do model impede amount_limit <= 0 no fluxo normal, mas dado legado ou edição direta na base ainda produziria um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece em cookie não-httpOnly, e a decisão arquitetural que deveria formalizar esse risco residual (ADR-2026-09-17-003) segue em proposed. |
