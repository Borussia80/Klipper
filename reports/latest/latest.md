# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `2c3fb345121e68279cf563bb28f98712fa723da2` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | critical |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-016 | 🟡 medium | architecture | 75 | BudgetCategoryCard.vue calcula os limiares de estouro de orçamento (ok/warn/alert) e o valor de overshoot exibidos ao usuário, mas não tem nenhum teste direto ou indireto cobrindo esses limiares. |
| ARCH-011 | 🟡 medium | architecture | 75 | Sem mudança desde a última auditoria: useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto. |
| ARCH-004 | 🟡 medium | architecture | 50 | Sem mudança desde a última auditoria: ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste de montagem. |
| ARCH-009 | 🟢 low | architecture | 36 | Melhorou parcialmente desde a última auditoria: Escape-para-fechar e restauração de foco ao gatilho ganharam teste em BaseModal.test.ts, mas o ciclo Tab/Shift+Tab no limite da lista focável (a própria função trap() de useFocusTrap) continua sem nenhuma cobertura. |
| ARCH-013 | 🟡 medium | architecture | 30 | Sem mudança desde a última auditoria: a lógica de sinal buy/sell tem uma terceira reimplementação em sufficient_quantity_for_sell que pode divergir silenciosamente da fonte de verdade usada por signed_cost (causa raiz documentada do bug real FIN-002). |
| ARCH-005 | 🟡 medium | architecture | 24 | Sem mudança desde a última auditoria: portadores.vue é a única página central do Wealth OS ainda sem teste de página. |
| FIN-008 | 🟡 medium | finance | 24 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| FIN-011 | 🔴 critical | finance | 23.33 | Quando um estorno grande em uma natureza supera a soma dos débitos das demais no mês, NaturezaSplitCalculator zera o pct de todas as naturezas — inclusive as que tiveram gasto real — repetindo, numa classe-irmã do mesmo cálculo, o bug que FIN-007 já corrigiu em PortfolioService#allocation usando nil em vez de 0.0 para base inválida. |
| ARCH-008 | 🟡 medium | architecture | 20 | Sem mudança desde a última auditoria: ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e o CSS scoped inteiro continuam duplicados. |
| ARCH-015 | 🟢 low | architecture | 18 | Sem mudança desde a última auditoria: a regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas (Nuxt e sua cadeia de build/dev), aceitas pelo gate de CI por desenho — o portão fica verde sem que a dívida seja corrigida. |
| FIN-005 | 🔴 critical | finance | 16 | BtgExtratoAdapter propaga o sinal da coluna 'Movimentação R$' sob uma suposição que o próprio código documenta como nunca confirmada contra um débito real, e esse sinal decide diretamente se a transação importada vira débito ou crédito — uma suposição errada inverteria despesas em receitas (ou o oposto) sem nenhum teste travando o comportamento esperado. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão. |
| ARCH-014 | 🟢 low | architecture | 12 | Sem mudança desde a última auditoria: o padrão visual de campo (label, wrapper de select, mensagem de erro) é reimplementado em CSS scoped duplicado em múltiplos modais de entidade fora do par de lançamento. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a redenção do token de reset de senha, única rota de autenticação pública sem exigir token válido previamente — continua sem qualquer rate limiting, ao contrário de sign_in, sign_up e da criação do próprio reset. |
| FIN-013 | 🟡 medium | finance | 5 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje; o risco é documentado pelo próprio autor no código e não é acionado pelo único agendamento existente, mas uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em outros dois calculators financeiros para a mesma situação; a validação do model impede amount_limit <= 0 no fluxo normal, mas dado legado ou edição direta na base ainda produziria um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie não-httpOnly, e o ADR-2026-09-17-003 que deveria formalizar essa decisão arquitetural segue em `proposed`, sem resolução. Nenhum sink de XSS explorável foi encontrado nesta auditoria (sem `v-html`/injeção de HTML dinâmico sem sanitização nos composables/server middleware revisados). |
