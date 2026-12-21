# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `3a615fb022ab37673e71d2a2b844999b123b25eb` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | critical |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| FIN-001 | 🟡 medium | finance | 120 | InstrumentReadout continua com o rótulo hardcoded '% da renda', então orcamento.vue exibe um rótulo semanticamente errado para a métrica que de fato calcula (% do orçamento alocado, não % da renda). |
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — sem mudança desde a última auditoria. |
| ARCH-004 | 🟡 medium | architecture | 72 | ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste de montagem — sem mudança desde a última auditoria. |
| ARCH-009 | 🟡 medium | architecture | 56 | O composable de focus trap compartilhado por todos os modais do app continua sem nenhuma cobertura de teste, direta ou indireta — sem mudança desde a última auditoria, mesmo com a criação de BaseModal.test.ts nesse período (o novo teste cobre outro aspecto do componente). |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| ARCH-016 | 🟡 medium | architecture | 30 | Os dois caminhos de erro `rescue ActiveRecord::RecordNotFound` de TransfersController (conta inválida/de outro usuário no create, transferência inexistente no update) não são exercitados por nenhum request spec. |
| FIN-011 | 🔴 critical | finance | 30 | Quando o total do mês é zero ou negativo (ex.: estorno grande superando os débitos de outras naturezas), NaturezaSplitCalculator reporta 0,0% para todas as naturezas mesmo havendo gasto real em alguma delas — repete, sem correção, a mesma classe de bug que FIN-007 já corrigiu em PortfolioService#allocation (nil em vez de 0.0 para razão sem base válida). |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal de 'Movimentação R$' para débitos sob uma suposição nunca verificada contra um extrato real com débito, e nenhum spec trava esse sinal — cálculo financeiro sem cobertura de borda, o que a seção financeira trata como severidade crítica por padrão. |
| ARCH-005 | 🟡 medium | architecture | 24 | De quatro páginas centrais do Wealth OS identificadas sem teste de página, só portadores.vue continua sem cobertura — sem mudança desde a última auditoria. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell — causa documentada do bug real FIN-002 quando duplicada — continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente. Sem mudança desde a última auditoria. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends (klipper-web e quebec-web) continuam com dependências moderate/low desatualizadas — incluindo o próprio Nuxt, dependência direta de produção — que o gate de CI aceita por design, então a dívida se acumula sem quebrar o build. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação dos campos e a maior parte do CSS scoped continuam duplicados quase byte a byte entre os dois arquivos — sem mudança desde a última auditoria. |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo (label, wrapper, mensagem de erro) é reimplementado em CSS scoped duplicado em pelo menos oito modais de entidade fora do par de lançamento — sem mudança desde a última auditoria. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado — sem mudança desde a última auditoria. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje; o risco é documentado pelo próprio autor e não é acionado pelo único agendamento existente, mas uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a redenção do token de reset de senha, única rota de autenticação pública sem exigir token válido previamente — continua sem qualquer rate limiting, ao contrário de sign_in, sign_up e da criação do próprio reset. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em outros dois calculators financeiros para a mesma situação de denominador inválido; a validação do model impede amount_limit <= 0 no fluxo normal, mas dado legado ou edição direta na base ainda produziria um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie não-httpOnly, e o ADR-2026-09-17-003 que deveria formalizar essa decisão arquitetural (aceitar o risco residual ou migrar para cookie HttpOnly + CSRF) segue em `proposed`, sem resolução. Nenhum sink de XSS explorável foi encontrado nesta auditoria (revisão manual de apps/klipper-web/components, server/middleware/csp.ts e composables não achou `v-html`/injeção de HTML dinâmico com conteúdo controlado pelo usuário — o único uso de `v-html`, em components/layout/MobileNav.vue:23,35, renderiza apenas SVGs hardcoded no próprio componente). |
