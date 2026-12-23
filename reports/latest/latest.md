# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `51a5d067c7aa3169208e31623cd6faa52125e859` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | critical |
| Segurança | critical |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| SEC-007 | 🔴 critical | security | 210 | O Klipper (Wealth OS de dados financeiros pessoais, single-tenant) não tem hoje nenhuma automação verificável que produza backup de produção: o script cifrado existe e é testado, mas nenhum workflow do repositório o aciona, e a última evidência documentada (ROADMAP.md) é de falha diária contínua por configuração ausente — um pré-requisito de liberação do próprio projeto permanece não cumprido. |
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — open()/close()/reset de payload e o auto-dismiss via setTimeout só são exercitados incidentalmente através de mocks em testes de componentes individuais. |
| ARCH-004 | 🟡 medium | architecture | 72 | ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste de montagem, sem mudança desde a última auditoria. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| ARCH-009 | 🟢 low | architecture | 30 | BaseModal.vue ganhou cobertura de teste para Escape/fechamento e restauração de foco desde a última auditoria, mas o ciclo de Tab/Shift+Tab do focus trap compartilhado por todos os modais do app continua sem nenhuma cobertura. |
| FIN-011 | 🔴 critical | finance | 30 | NaturezaSplitCalculator zera o pct de TODAS as naturezas quando o total do mês é zero ou negativo, mesmo que uma delas tenha gasto real diferente de zero, repetindo sem correção a classe de bug que FIN-007 já corrigiu em PortfolioService#allocation. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal de 'Movimentação R$' sob uma suposição documentada como não verificada contra nenhum débito real, e nenhum teste trava esse sinal antes dele virar transaction_type em TransactionWriter. |
| ARCH-005 | 🟡 medium | architecture | 24 | portadores.vue continua sendo a única página central do Wealth OS sem teste de página, sem mudança desde a última auditoria. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell, documentada no próprio arquivo como causa do bug real FIN-002 quando duplicada, continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas (incluindo cadeias de build/teste), e o gate de CI (que só bloqueia high/critical) continua verde sem que a dívida seja corrigida. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante sem documentação nem proteção contra regressão. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | O template dos dois modais de lançamento divergiu por causa de funcionalidades novas em ModalNovoLancamento (confirmação de descarte, conta de destino), mas o CSS scoped inteiro continua duplicado quase byte a byte entre os dois arquivos. |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo (label, wrapper, mensagem de erro) continua reimplementado em CSS scoped duplicado e levemente inconsistente entre vários modais de entidade fora do par de lançamento. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje; uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | A redenção do token de reset de senha — única rota pública que aceita um segredo sem autenticação prévia — continua sem rate limiting, ao contrário de sign_in, sign_up e da própria criação do reset. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em outros dois calculators financeiros para a mesma situação; dado legado ou edição direta na base com amount_limit <= 0 produziria um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie não-httpOnly, e a decisão arquitetural que deveria aceitar esse risco residual ou substituí-lo continua em `proposed`, sem resolução, há mais de três meses. |
