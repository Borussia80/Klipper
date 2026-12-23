# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `b659a5a2a57ead52960d263c3443489438f8a9f8` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | critical |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — open()/close()/reset de payload e o auto-dismiss via setTimeout só são exercitados incidentalmente através de mocks em testes de componentes individuais. Sem mudança desde a última auditoria. |
| ARCH-004 | 🟡 medium | architecture | 72 | De quatro modais financeiros sem nenhuma cobertura identificados na auditoria anterior, dois (ModalNovaConta, ModalEditarCartao) já ganharam teste de montagem; ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste. ModalMount.vue também não tem teste, mas é só um dispatcher condicional sem lógica própria — risco residual bem menor que os outros dois. Sem mudança desde a última auditoria. |
| ARCH-009 | 🟡 medium | architecture | 70 | Desde a última auditoria, BaseModal.test.ts passou a cobrir indiretamente Escape->emit('close') e a restauração de foco ao elemento que disparou a abertura (a função deactivate de useFocusTrap). A lacuna real que resta é mais estreita do que o registrado antes: a função trap() em si — o comportamento de Tab/Shift+Tab que impede o foco de escapar do modal nas bordas da lista focável — continua sem nenhum teste, direto ou indireto. |
| ARCH-033 | 🟡 medium | architecture | 50 | BudgetCategoryCard concentra a lógica que decide se uma categoria aparece como 'ok'/'warn'/'alert' (o sinal visual de estouro de orçamento ao usuário) e o cálculo de overshoot, mas nenhum teste exercita diretamente os limites 80%/100% nem o gating de canEditReimbursement por category_type — a única cobertura indireta (orcamento.test.ts) nunca chega perto do limiar de alerta nem faz asserção sobre ele. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF continua sem poder ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído. |
| FIN-011 | 🔴 critical | finance | 30 | NaturezaSplitCalculator continua usando 0.0 em vez de nil quando o total do mês não é positivo, fazendo o gráfico de natureza exibir 0% para categorias com gasto real sempre que outra natureza (ex.: um estorno grande) derruba o total do mês a zero ou negativo. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter continua propagando o sinal de débito do extrato de conta-investimento BTG sob uma suposição não verificada, sem nenhum teste travando esse sinal. |
| ARCH-005 | 🟡 medium | architecture | 24 | De quatro páginas centrais do Wealth OS sem nenhum teste de página identificadas na auditoria anterior, três (dashboard, contas, orçamento) já foram corrigidas; só portadores.vue continua sem teste de página. Sem mudança desde a última auditoria. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell (documentada no próprio arquivo como causa do bug real FIN-002 quando duplicada) continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql — uma mudança na regra de sinal pode divergir silenciosamente na validação de venda sem que esse teste acuse. Sem mudança desde a última auditoria. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas — incluindo o próprio Nuxt — que o gate de CI aceita por design (só bloqueia high/critical), então o portão fica verde sem que a dívida seja corrigida. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary continuam sem teste de borda para gasto líquido negativo (estorno maior que despesa na mesma categoria no mês). |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e a maior parte do CSS scoped continuam duplicados quase byte a byte entre os dois arquivos — sem mudança desde a última auditoria. |
| ARCH-034 | 🟢 low | architecture | 9 | BankIcon não tem nenhum teste cobrindo a função de slug matching, e a chave 'bb ' no SLUG_MAP deixa passar silenciosamente o caso de instituição digitada exatamente como 'BB' (sem texto depois), que cai no fallback de inicial em vez do ícone do Banco do Brasil — impacto puramente cosmético (fallback ainda funciona), mas sem teste que capture esse comportamento. |
| ARCH-014 | 🟢 low | architecture | 8 | O padrão de label de campo (.flbl) já não está duplicado — hoje é uma classe utilitária global em main.css reaproveitada por praticamente todos os modais de entidade, o que resolve a maior parte do escopo original deste finding. O que ainda se repete, de forma restrita a dois arquivos, é a regra .form-error (mensagem de erro inline) declarada de forma idêntica em ModalEditarConta.vue e ModalEditarMembro.vue. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado — sem mudança desde a última auditoria. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService.call promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje, então uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | A rota de redenção do token de reset de senha (PATCH /api/v1/password_resets/:token) continua sem qualquer rate limiting, permitindo força bruta de token sem limite de tentativas por IP. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary diverge da convenção nil já estabelecida em outros dois calculators financeiros para orçamento sem limite válido, mostrando '0% usado' em vez de sinalizar ausência de limite se algum dado legado tiver amount_limit <= 0. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie não-httpOnly, e o ADR que deveria formalizar essa decisão arquitetural (aceitar o risco com mitigação via CSP, ou migrar para cookie HttpOnly) segue sem resolução. |
