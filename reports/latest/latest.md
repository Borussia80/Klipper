# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `11e5a6e00380d70ea3dc92466f498bdf22e59ed3` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | medium |
| Segurança | critical |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-018 | 🔴 critical | architecture | 224 | Cálculo financeiro que decide o selo 'ESTOURADO' do orçamento (status/overshoot) continua sem nenhum teste e ainda duplica formatação de moeda fora do helper testado — violação direta da Regra de Ouro do Agente (cálculo financeiro sem teste). Este mesmo gap já foi catalogado e re-detectado sob natural_keys quase idênticos em pelo menos três auditorias anteriores (budget-category-card-status-thresholds-untested, budget-category-card-status-threshold-untested, budget-category-card-threshold-logic-untested, todas consolidadas como duplicatas desta), e a última vez em que este natural_key foi efetivamente visto foi 2026-12-21 — reabrindo agora. |
| SEC-010 | 🔴 critical | security | 210 | O Klipper (Wealth OS de dados financeiros pessoais, single-tenant) continua sem nenhuma automação verificável de backup de produção: o script cifrado existe e é testado, mas nada no repositório o aciona. |
| ARCH-017 | 🟠 high | architecture | 168 | login.vue é o único ponto de entrada de autenticação e criação de conta de todo o app, com lógica real de alternância de modo e validação, e não tem nenhum teste de página. Este mesmo gap já recebeu dois IDs quase idênticos em auditorias anteriores (login-page-no-test, login-page-no-test-coverage), ambos consolidados como duplicatas deste natural_key — reabrindo agora. |
| ARCH-011 | 🟠 high | architecture | 130.67 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — open()/close()/reset de payload e o auto-dismiss via setTimeout só são exercitados incidentalmente através de mocks em testes de componentes individuais. Sem mudança desde a última auditoria. |
| ARCH-028 | 🟠 high | architecture | 112 | O middleware global de autenticação da SPA — que decide se uma rota é pública, dispara o refresh de token e redireciona para /login ou /dashboard — não tem nenhum teste direto; a suíte atual só o atravessa incidentalmente. Sem mudança desde a última auditoria. |
| ARCH-004 | 🟡 medium | architecture | 62.5 | ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste de montagem, sem mudança desde a última auditoria. |
| ARCH-005 | 🟡 medium | architecture | 62.5 | portadores.vue continua sendo a única página central do Wealth OS sem teste de página, sem mudança desde a última auditoria. |
| ARCH-016 | 🟡 medium | architecture | 50 | Os dois caminhos de erro rescue ActiveRecord::RecordNotFound de TransfersController (conta inválida/de outro usuário no create, transferência inexistente no update) não são exercitados por nenhum request spec. |
| ARCH-009 | 🟡 medium | architecture | 48 | BaseModal.test.ts cobre indiretamente Escape->close e a restauração de foco ao elemento que disparou a abertura (deactivate de useFocusTrap), mas a função trap() em si — Tab/Shift+Tab que impede o foco de escapar do modal nas bordas da lista focável — continua sem nenhum teste, direto ou indireto. Sem mudança desde a última auditoria. |
| ARCH-029 | 🟡 medium | architecture | 42 | A geração da política de Content-Security-Policy e a injeção de nonce via regex no HTML renderizado não têm nenhuma cobertura de teste; uma regressão no regex de injeção ou na lógica de connect-src por ambiente passaria despercebida até produção. |
| SEC-013 | 🟡 medium | security | 36 | A proteção contra DNS rebinding/Host header attack depende inteiramente de uma env var externa; se ausente, o Rails volta ao estado totalmente aberto sem nenhum aviso. |
| ARCH-020 | 🟡 medium | architecture | 33.33 | BudgetEngine#summary dispara múltiplas queries de presença por mês para cada budget via CategoryRecurrenceCalculator, sem lote, enquanto o service irmão ReimbursementCoverageCalculator já resolve o mesmo problema com uma query agregada única — o carregamento da página de orçamento escala linearmente com o número de categorias orçadas. |
| ARCH-013 | 🟡 medium | architecture | 30 | A lógica de sinal buy/sell continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql — uma mudança na regra de sinal pode divergir silenciosamente na validação de venda sem que esse teste acuse. Sem mudança desde a última auditoria. |
| FIN-011 | 🟡 medium | finance | 30 | NaturezaSplitCalculator usa 0.0 em vez de nil quando o total do mês não é positivo, fazendo o gráfico de natureza exibir 0% para categorias com gasto real sempre que outra natureza (ex.: um estorno grande) derruba o total do mês a zero ou negativo. |
| FIN-005 | 🟡 medium | finance | 28 | BtgExtratoAdapter continua propagando o sinal de débito do extrato de conta-investimento BTG sob uma suposição não verificada, sem nenhum teste travando esse sinal. |
| ARCH-022 | 🟢 low | architecture | 27 | ReimbursementCoverageCard não tem teste e duplica formatação de moeda fora do helper testado, mas o risco é majoritariamente cosmético (drift de formatação), não um bug de cálculo. |
| ARCH-008 | 🟡 medium | architecture | 20 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e a maior parte do CSS scoped continuam duplicados quase byte a byte entre os dois arquivos — sem mudança desde a última auditoria. |
| ARCH-031 | 🟢 low | architecture | 18 | Todas as respostas de erro 422 da API usam o símbolo de status :unprocessable_entity, que o próprio Rack já marca como deprecated em favor de :unprocessable_content — uma futura atualização de Rack/Rails quebra silenciosamente o status code dessas respostas se não for migrado antes. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas (incluindo o próprio Nuxt), que o gate de CI aceita por design (só bloqueia high/critical). |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary continuam sem teste de borda para gasto líquido negativo (estorno maior que despesa na mesma categoria no mês). |
| ARCH-015 | 🟢 low | architecture | 12 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado — sem mudança desde a última auditoria. |
| ARCH-006 | 🟢 low | architecture | 9 | A extração para calculators desenhada em ADR-2026-09-16-001.md foi aplicada à maioria das actions de ReportsController, mas data_health e net_worth continuam agregando dados inline no controller em vez de delegar a um Calculator, misturando os dois padrões no mesmo arquivo. |
| ARCH-014 | 🟢 low | architecture | 8 | O padrão de label de campo (.flbl) já não está duplicado — hoje é classe utilitária global reaproveitada pela maioria dos modais. O que ainda se repete, restrito a dois arquivos, é a regra .form-error declarada de forma idêntica em ModalEditarConta.vue e ModalEditarMembro.vue. |
| ARCH-027 | 🟢 low | architecture | 8 | O lint do frontend está limpo de erros, mas acumula os mesmos 8 warnings de higiene (v-html sem sanitização declarada e props sem valor padrão) da auditoria anterior, sem solução. |
| FIN-013 | 🟡 medium | finance | 6 | NetWorthSnapshotService.call aceita um parâmetro at: que não é de fato aplicado aos saldos/posições somados, podendo sobrescrever um snapshot histórico com dados de hoje se chamado com uma data passada. |
| SEC-005 | 🟢 low | security | 6 | A rota de redenção do token de reset de senha (PATCH /api/v1/password_resets e /:token) continua sem qualquer rate limiting por IP, diferente da rota de criação do pedido de reset. |
| FIN-010 | 🟢 low | finance | 4.5 | BudgetEngine#summary diverge da convenção nil já estabelecida em outros dois calculators financeiros para orçamento sem limite válido, mostrando '0% usado' em vez de sinalizar ausência de limite se algum dado legado tiver amount_limit <= 0. |
| ARCH-030 | 🟢 low | architecture | 4 | useCountUp e useChartTokens são composables completos, com lógica própria não trivial, que não são chamados em nenhum lugar do app — código morto sem nenhum consumidor. |
| ARCH-034 | 🟢 low | architecture | 2 | BankIcon não tem nenhum teste cobrindo a função de slug matching, e a chave 'bb ' no SLUG_MAP deixa passar silenciosamente o caso de instituição digitada exatamente como 'BB' (sem texto depois), que cai no fallback de inicial em vez do ícone do Banco do Brasil — impacto puramente cosmético (fallback ainda funciona), mas sem teste que capture esse comportamento. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie sem httpOnly, e o ADR que formalizaria essa decisão arquitetural (aceitar o risco com mitigação via CSP, ou migrar para cookie HttpOnly) segue sem resolução. |
