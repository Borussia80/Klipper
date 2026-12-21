# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `53adb0b02a6a5676d497e1d60b3c8bbd9ba5e44d` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | high |
| Domínio financeiro | high |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-016 | 🔴 critical | architecture | 192 | Cálculo financeiro que decide o selo 'ESTOURADO' do orçamento (status/overshoot) não tem nenhum teste, e ainda duplica formatação de moeda fora do helper testado — violação direta da Regra de Ouro do Agente (cálculo financeiro sem teste). |
| ARCH-011 | 🟠 high | architecture | 112 | useModal e useToast, os dois composables-singleton mais usados do app, continuam sem nenhum teste direto — open()/close()/reset de payload e auto-dismiss só são exercitados incidentalmente via mocks em testes de outros componentes. |
| SEC-007 | 🟢 low | security | 108 | Saldo de conta, valor de transação e limite de orçamento — dados financeiros pessoais do usuário — não estão na lista de filter_parameters, então aparecem em texto puro na linha 'Parameters:' do log de produção a cada request que os envia. |
| ARCH-004 | 🟡 medium | architecture | 72 | Dos quatro modais financeiros sem cobertura identificados originalmente, dois (ModalNovaConta, ModalEditarCartao) já foram corrigidos; ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste de montagem. |
| ARCH-017 | 🟡 medium | architecture | 50 | A página de login/signup, que decide o fluxo de entrada no app e trata erros de API, não tem nenhum teste de página, diferente de praticamente todas as outras páginas substanciais do app. |
| ARCH-018 | 🟡 medium | architecture | 42 | BudgetEngine#summary dispara 6 queries de presença por mês para cada budget via CategoryRecurrenceCalculator, sem lote, enquanto o service irmão (ReimbursementCoverageCalculator) já resolve o mesmo problema com uma query agregada única — o carregamento da página de orçamento escala linearmente com o número de categorias orçadas. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF continua sem poder ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira; o ADR que formaliza a correção permanece proposto, não implementado. |
| ARCH-009 | 🟡 medium | architecture | 40 | Desde a última auditoria, Escape-para-fechar e restauração de foco no BaseModal passaram a ser testados, mas o comportamento central do focus trap — Tab no último elemento voltar ao primeiro e Shift+Tab no primeiro ir ao último — continua inteiramente sem teste. |
| FIN-011 | 🔴 critical | finance | 30 | NaturezaSplitCalculator reporta pct 0.0 para todas as naturezas quando o total do mês é zero ou negativo (ex.: um estorno grande superando os débitos de outras naturezas), mesmo com gasto real não nulo em alguma natureza — repete a mesma classe de bug já corrigida em PortfolioService#allocation (FIN-007) sem receber a mesma correção. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter continua propagando o sinal buy/sell de 'Movimentação R$' sob uma suposição documentada como não verificada contra nenhum débito real, sem nenhum teste travando esse sinal — violação direta da regra de cálculo financeiro sem cobertura de borda. |
| SEC-006 | 🟢 low | security | 25 | O access token da SPA fica em um cookie legível por JavaScript (não HttpOnly), ampliando a superfície de um XSS para roubo de sessão, enquanto o refresh token já está corretamente protegido. |
| ARCH-005 | 🟡 medium | architecture | 24 | Das quatro páginas centrais do Wealth OS sem teste identificadas originalmente, três já foram corrigidas; só portadores.vue continua sem teste de página. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell tem uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade já existente entre signed_cost e signed_cost_sql — uma mudança na regra de sinal pode divergir silenciosamente na validação de venda sem que esse teste acuse. |
| SEC-005 | 🟢 low | security | 20 | O endpoint que resgata o token de redefinição de senha (PATCH /api/v1/password_resets/:token) continua sem nenhum rate limit, permitindo tentativas ilimitadas de força bruta contra um token de 30 minutos. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão. |
| ARCH-019 | 🟢 low | architecture | 12 | useCountUp implementa easing, RAF e o curto-circuito de reduced-motion sem nenhum teste; o risco é baixo porque o composable só anima um número já calculado por outro lugar, não decide valor financeiro. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e quase todo o CSS scoped continuam duplicados entre os dois arquivos. |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo com select customizado (.fi/.fi-sel/.sel-wrap/.sel-caret) é reimplementado em CSS scoped duplicado em pelo menos quatro modais de entidade, então qualquer ajuste visual precisa ser replicado manualmente em cada arquivo. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje, então uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-003 | 🟢 low | security | 4.8 | apps/klipper-web continua com dependências de desenvolvimento/build desatualizadas com CVEs moderate/low conhecidas (sem nenhuma high/critical), a maioria com correção disponível só via bump major. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 em pct_used quando amount_limit não é positivo, divergindo da convenção nil já estabelecida em outros dois calculators financeiros para o mesmo tipo de denominador inválido — a validação do model impede amount_limit<=0 no fluxo normal, então o risco real hoje é limitado a dado legado/edição direta na base. |
| ARCH-020 | 🟢 low | architecture | 2.7 | ReimbursementCoverageCard não tem teste e duplica formatação de moeda fora do helper testado, mas o risco é majoritariamente cosmético (drift de formatação), não um bug de cálculo. |
