# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `86755a8c01f5620568dfed45e998aeb3671d47d7` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | critical |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — open()/close()/reset de payload e o auto-dismiss via setTimeout só são exercitados incidentalmente através de mocks em testes de componentes individuais; sem mudança desde a última auditoria. |
| ARCH-004 | 🟡 medium | architecture | 72 | De quatro modais financeiros sem cobertura identificados na auditoria anterior, dois (ModalNovaConta, ModalEditarCartao) já ganharam teste de montagem; ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste. ModalMount.vue também segue sem teste, mas é só um dispatcher condicional sem lógica própria. |
| ARCH-009 | 🟡 medium | architecture | 56 | Desde a última auditoria, BaseModal.test.ts passou a cobrir Escape e restauração de foco ao trigger original — melhora real. Mas o núcleo do composable de focus trap compartilhado por todos os modais, o ciclo de Tab/Shift+Tab no limite da lista focável (useFocusTrap.ts:14-25), continua sem nenhuma cobertura direta ou indireta. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| FIN-011 | 🔴 critical | finance | 30 | NaturezaSplitCalculator reporta 0,0% para uma natureza com gasto real sempre que o total do mês não é positivo (ex.: estorno grande superando os débitos), repetindo a classe de bug já corrigida em PortfolioService#allocation. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal de débito/crédito do extrato BTG sob uma suposição documentada como não verificada contra nenhum débito real, e nenhum teste trava esse sinal — violação direta da regra de cálculo financeiro sem cobertura de borda. |
| ARCH-005 | 🟡 medium | architecture | 24 | De quatro páginas centrais do Wealth OS sem teste de página identificadas na auditoria anterior, três (dashboard, contas, orçamento) já foram corrigidas; só portadores.vue continua sem teste de página. Sem mudança desde a última auditoria. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell — documentada no próprio arquivo como causa do bug real FIN-002 quando duplicada — continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql; uma mudança na regra de sinal pode divergir silenciosamente na validação de venda sem que esse teste acuse. Sem mudança desde a última auditoria. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends (klipper-web e quebec-web) continuam com dependências moderate/low desatualizadas — incluindo o próprio Nuxt, dependência direta de produção — que o gate de CI aceita por design (só bloqueia high/critical), então o portão fica verde sem que a dívida seja corrigida. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante sem documentação nem proteção contra regressão. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e o CSS scoped inteiro continuam duplicados quase byte a byte entre os dois arquivos — sem mudança desde a última auditoria. |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo é reimplementado em CSS scoped duplicado em múltiplos modais de entidade fora do par de lançamento, então qualquer ajuste visual precisa ser replicado manualmente em cada arquivo e tende a divergir — sem mudança desde a última auditoria. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado — sem mudança desde a última auditoria. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje; uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a redenção do token de reset de senha, única rota de autenticação pública sem exigir token válido previamente — continua sem qualquer rate limiting, ao contrário de sign_in, sign_up e da criação do próprio reset. |
| SEC-007 | 🟢 low | security | 4.8 | POST /api/v1/auth/refresh é o único endpoint de autenticação pública fora da allowlist de throttle por IP em rack_attack.rb; como o refresh token é um JWT HS256 (não adivinhável por brute force), o risco não é credential stuffing como nos outros, mas sim ausência de defesa contra flood/DoS nesse endpoint específico — não há evidência direta de exploração observável no checkout. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em outros dois calculators financeiros para a mesma situação de denominador inválido. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA continua exposto a JavaScript via cookie não-httpOnly, e a decisão arquitetural que deveria aceitar ou mitigar esse risco (ADR-2026-09-17-003) segue sem resolução. |
