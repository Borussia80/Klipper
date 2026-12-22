# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `3b84e6f5f2a80e71509aefe8cb74f1d62d6d3fcb` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | high |
| Domínio financeiro | critical |
| Segurança | medium |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto; open()/close()/reset de payload e o auto-dismiss via setTimeout só são exercitados incidentalmente através de mocks em testes de outros componentes. |
| ARCH-016 | 🟡 medium | architecture | 75 | login.vue é o ponto de entrada de autenticação de todo o app e contém lógica própria (alternância login/signup, validação de confirmação de senha, mapeamento de erros de signup) sem nenhum teste de página, apesar de useAuth — a camada que ela consome — já estar bem coberta. |
| ARCH-004 | 🟡 medium | architecture | 72 | De quatro modais financeiros sem nenhuma cobertura identificados em auditorias anteriores, ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste de montagem. ModalMount.vue também não tem teste, mas é só um dispatcher condicional sem lógica própria — risco residual bem menor que os outros dois. |
| SEC-007 | 🟠 high | security | 72 | O script de backup cifrado do banco de produção existe e tem teste, mas nenhum pipeline de CI/CD no repositório o aciona — não há como confirmar que backups do banco de patrimônio pessoal estejam de fato sendo gerados periodicamente. |
| ARCH-009 | 🟡 medium | architecture | 56 | Desde a última auditoria (ARCH-009), BaseModal.vue ganhou teste de montagem cobrindo Escape e restauração de foco — uma melhora real — mas o ciclo de Tab/Shift+Tab nos limites da lista focável (a parte mais fácil de quebrar silenciosamente ao reordenar campos de um modal) continua sem nenhuma cobertura, direta ou indireta. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| FIN-011 | 🔴 critical | finance | 30 | Quando o total do mês é zero ou negativo (ex: estorno grande supera os débitos de outras naturezas), NaturezaSplitCalculator zera o pct de TODAS as naturezas mesmo que uma delas tenha gasto real diferente de zero, repetindo a mesma classe de bug que FIN-007 já corrigiu em PortfolioService#allocation (que usa nil para base inválida em vez de 0.0 para todos). |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal da coluna 'Movimentação R$' como se já viesse correto da origem (negativo = débito), mas essa suposição nunca foi verificada contra nenhum débito real nem travada por teste — uma inversão de sinal nessa coluna inflaria silenciosamente o saldo/patrimônio de qualquer usuário que importe um extrato BTG com débito. |
| ARCH-005 | 🟡 medium | architecture | 24 | De quatro páginas centrais do Wealth OS sem nenhum teste de página identificadas em auditorias anteriores (dashboard, contas, orçamento, portadores), só portadores.vue continua sem teste de página. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell — causa raiz do bug real FIN-002 quando duplicada — continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql; uma mudança na regra de sinal pode divergir silenciosamente na validação de venda sem que esse teste acuse. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas, incluindo o Nuxt em produção, que o gate de CI aceita por design. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão — violação direta da regra de cálculo financeiro sem teste de borda. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e a maior parte do CSS scoped continuam duplicados quase byte a byte entre os dois arquivos. |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo (label, wrapper de select, mensagem de erro) é reimplementado em CSS scoped duplicado em pelo menos dez modais de entidade, então qualquer ajuste visual precisa ser replicado manualmente em cada arquivo e tende a divergir. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje; o risco é documentado pelo próprio autor no comentário do arquivo e não é acionado pelo único agendamento existente, mas uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token, a redenção do token de reset de senha, continua sem qualquer rate limiting, diferente de sign_in, sign_up e da criação do próprio reset. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada por PortfolioService#allocation e ReimbursementCoverageCalculator#call para a mesma situação de denominador inválido; a validação do model impede amount_limit <= 0 no fluxo normal, mas dado legado ou edição direta na base ainda produziria um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie não-httpOnly, e a decisão arquitetural que deveria formalizar esse risco residual (ADR-2026-09-17-003) segue em aberto. |
| SEC-008 | 🟢 low | security | 1.2 | Os endpoints autenticados que re-exigem `current_password` (troca de senha, troca de e-mail, exclusão de conta) não têm rate limiting, permitindo tentativas ilimitadas de adivinhar a senha atual por quem já possui um access token válido roubado. |
