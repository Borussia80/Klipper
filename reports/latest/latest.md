# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `a911396dd8ed9692b641f9b817bcda251c22805c` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | high |
| Domínio financeiro | high |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — open()/close()/reset de payload e o auto-dismiss via setTimeout só são exercitados incidentalmente por mocks em testes de componentes individuais. |
| ARCH-004 | 🟡 medium | architecture | 72 | Dos quatro modais financeiros sem cobertura identificados originalmente, ModalNovaConta e ModalEditarCartao já ganharam teste de montagem; ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste, sem mudança desde a auditoria de 2026-11-19. |
| ARCH-009 | 🟢 low | architecture | 45 | Desde a auditoria de 2026-11-19, BaseModal.test.ts passou a cobrir 2 dos 3 comportamentos do focus trap (Escape e restauração de foco); só o ciclo de Tab/Shift+Tab no limite da lista focável (useFocusTrap.ts#trap) permanece sem cobertura — risco residual bem menor que antes, mas o comportamento de teclado mais fácil de quebrar numa refatoração continua sem rede de segurança. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| FIN-011 | 🔴 critical | finance | 30 | Quando o total do mês é zero ou negativo (ex.: um estorno grande superando os débitos de outras naturezas), NaturezaSplitCalculator zera o pct de TODAS as naturezas mesmo que uma delas tenha gasto real diferente de zero, repetindo a mesma classe de bug que FIN-007 já corrigiu em PortfolioService#allocation. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal de 'Movimentação R$' do extrato BTG sob uma suposição explicitamente não verificada contra nenhum débito real, e nenhum teste trava esse sinal — violação direta da regra de cálculo financeiro sem cobertura de borda, sobre um dado que alimenta patrimônio. |
| ARCH-005 | 🟡 medium | architecture | 24 | Das quatro páginas centrais do Wealth OS sem teste identificadas originalmente, dashboard/contas/orçamento já foram corrigidas; portadores.vue continua sendo a única sem teste de página, sem mudança desde a auditoria de 2026-11-19. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell — já documentada no próprio arquivo como causa do bug real FIN-002 quando duplicada — continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql; uma mudança na regra de sinal pode divergir silenciosamente na validação de venda sem que esse teste acuse. |
| SEC-003 | 🟢 low | security | 18 | Nuxt e dependências transitivas de build (node-forge, minimatch/glob, css-what/svgo, semver, seroval, terser) seguem na faixa moderate/low em klipper-web e quebec-web; o gate de CI aceita por design (corte em high), então a dívida persiste sem bloquear PRs. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e o CSS scoped inteiro continuam duplicados quase byte a byte entre os dois arquivos, sem mudança desde a auditoria de 2026-11-19. |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo (label, wrapper, mensagem de erro) continua sendo reimplementado em CSS scoped duplicado em múltiplos modais de entidade fora do par de lançamento, então qualquer ajuste visual precisa ser replicado manualmente em cada arquivo e tende a divergir — sem mudança desde a auditoria de 2026-11-19. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' permanece duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado, sem mudança desde a auditoria de 2026-11-19. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje; o risco é documentado pelo próprio autor e não é acionado pelo único agendamento existente, mas uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a redenção do token de reset de senha, única rota de autenticação pública sem exigir token válido previamente — continua sem qualquer rate limiting, ao contrário de sign_in, sign_up e da criação do próprio reset. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada por PortfolioService e ReimbursementCoverageCalculator para a mesma situação de denominador inválido; dado legado ou edição direta na base ainda produz um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| SEC-006 | 🟢 low | security | 4 | A assimetria de armazenamento de token (access token em cookie legível por JS vs. refresh token httpOnly) continua sem decisão formalizada no ADR-2026-09-17-003, embora a mitigação de CSP que o próprio ADR recomendava como caminho preferido já tenha sido implementada em produção, reduzindo o risco residual que o finding descreve sem que o registro reflita isso. |
