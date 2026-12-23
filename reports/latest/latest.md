# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `513f1e7bed63abccf72ec4ccf79d5657121d13be` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | high |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — open()/close()/reset de payload e o auto-dismiss via setTimeout só são exercitados incidentalmente através de mocks em testes de componentes individuais, sem mudança desde a última auditoria. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF continua sem nenhuma referência persistida ao arquivo/lote de origem, então não é possível rastreá-la de volta ao import depois que ele é concluído, violando o requisito de rastreabilidade da seção financeira. |
| ARCH-004 | 🟡 medium | architecture | 37.5 | De quatro modais financeiros sem nenhuma cobertura identificados originalmente, dois (ModalNovaConta, ModalEditarCartao) já ganharam teste de montagem; ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste. |
| ARCH-009 | 🟡 medium | architecture | 30 | O ciclo de Tab/Shift+Tab no limite da lista focável do focus trap compartilhado por todos os modais continua sem cobertura; Escape e a restauração de foco ao gatilho, que também faziam parte deste finding, já foram cobertos por BaseModal.test.ts desde a última auditoria. |
| FIN-011 | 🔴 critical | finance | 30 | NaturezaSplitCalculator apresenta 0% de participação para uma natureza com gasto real sempre que o total do mês (soma entre naturezas) é zero ou negativo, repetindo a mesma classe de dado financeiro inventado que PortfolioService#allocation já corrigiu em FIN-007. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal de valor de um extrato bancário real (não um mock) sob uma suposição não verificada e sem nenhum teste de borda, violando diretamente a regra de integridade de cálculo financeiro sem cobertura. |
| ARCH-005 | 🟡 medium | architecture | 24 | De quatro páginas centrais do Wealth OS sem nenhum teste de página identificadas originalmente, três (dashboard, contas, orçamento) já foram corrigidas; só portadores.vue continua sem teste de página. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell — documentada no próprio arquivo como causa do bug real FIN-002 quando duplicada — continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql. |
| SEC-003 | 🟢 low | security | 18 | Os dois frontends Nuxt seguem com dependências moderate/low desatualizadas — incluindo o próprio Nuxt — e o CI não tem nenhum gate de `npm audit` que torne essa dívida visível ou bloqueante. |
| FIN-012 | 🟡 medium | finance | 16 | O caso de borda de gasto líquido negativo numa categoria orçada (estorno supera a despesa do mês) nunca é exercitado por teste, deixando o comportamento resultante de spent/remaining/pct_used sem documentação nem proteção contra regressão. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, e o CSS scoped continua quase inteiramente duplicado entre os dois arquivos (o template de apresentação, por outro lado, já divergiu mais do que 'byte a byte' por causa dos fluxos de descarte/transferência/origem específicos de cada modo). |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo (label, wrapper, seletor, mensagem de erro) é reimplementado em CSS scoped duplicado em múltiplos modais de entidade fora do par de lançamento, então qualquer ajuste visual precisa ser replicado manualmente em cada arquivo e tende a divergir. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService.call promete 'patrimônio em at:' mas a implementação sempre calcula com saldos/posições de hoje, então uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a única rota de autenticação pública sem exigir token válido previamente — continua sem qualquer rate limiting, diferente de sign_in, sign_up e da criação do próprio reset. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary continua usando 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada por outros dois calculators financeiros, então dado legado ou editado diretamente na base com amount_limit <= 0 produziria um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA continua exposto a JavaScript via cookie não-httpOnly, e a decisão arquitetural que formalizaria esse risco residual (ADR-2026-09-17-003) segue sem resolução. |
