# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `79146f52c5acf712bf5fa5e8f2e69f9fdfb5d102` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | high |
| Domínio financeiro | critical |
| Segurança | low |

## Possible Regressions

- **FIN-011** — medium → critical: apps/klipper-api/app/services/natureza_split_calculator.rb:53 — `pct: total.positive? ? (amount / total * 100).round(1) : 0.0`; apps/klipper-api/spec/services/natureza_split_calculator_spec.rb:81-87 trava explicitamente `pct` igual a 0.0 (não nil) quando o total do mês não é positivo, enquanto apps/klipper-api/app/services/portfolio_service.rb:22 já usa nil no mesmo cenário (base zero/negativa) para o mesmo tipo de razão.
- **FIN-005** — medium → critical: apps/klipper-api/app/services/pdf_adapters/btg_extrato_adapter.rb:15-19 — comentário declara 'Confirmado apenas contra 1 relatório real com 5 lançamentos, todos RENDIMENTOS (crédito). Sem exemplo real de débito [...] assume-se que a coluna já usa o sinal correto na origem'; apps/klipper-api/spec/services/pdf_adapters/btg_extrato_adapter_spec.rb (todas as 5 asserções, incluindo a fixture real em btg_extrato.pdf, usam apenas descrições que batem /RENDIMENTOS/, sem nenhum exemplo de linha de débito).
- **FIN-010** — low → medium: apps/klipper-api/app/services/budget_engine.rb:16 — `pct = budget.amount_limit.positive? ? (spent / budget.amount_limit * 100).round(1) : 0.0`; apps/klipper-api/spec/services/budget_engine_spec.rb:59-63 trava explicitamente 0.0 para amount_limit <= 0, mesma convenção divergente de PortfolioService/ReimbursementCoverageCalculator (nil).

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-018 | 🔴 critical | architecture | 288 | O cálculo de estouro de orçamento e os limiares de status (80%/100%) exibidos no card de categoria do orçamento não têm nenhum teste, direto ou indireto — violação da Regra de Ouro (cálculo financeiro sem teste). |
| ARCH-011 | 🟠 high | architecture | 283.5 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — sem mudança desde a última auditoria. |
| SEC-010 | 🟡 medium | security | 73.5 | O script de backup cifrado do banco de produção existe e é testado, mas nenhum pipeline do repositório o aciona periodicamente — ponto já identificado e aceito como débito não-P0 pelo próprio ROADMAP.md para a fase atual, mas sem nenhum gate que impeça a transição para 'operação definitiva' (dado financeiro real) antes de o backup existir de fato. |
| ARCH-009 | 🟡 medium | architecture | 60 | BaseModal.test.ts já cobre indiretamente Escape e a restauração de foco de useFocusTrap, mas a função trap() em si — o comportamento de Tab/Shift+Tab que impede o foco de escapar do modal — continua sem nenhum teste, direto ou indireto. |
| ARCH-020 | 🟡 medium | architecture | 37.5 | BudgetEngine#summary recalcula a recorrência de cada categoria com 6 queries individuais por budget (N+1), sem lote nem cache entre categorias da mesma página. |
| ARCH-016 | 🟡 medium | architecture | 30 | Os ramos de erro 'conta inválida' e 'transferência não encontrada' de TransfersController#create/#update nunca são exercitados por nenhum teste da suíte. |
| FIN-011 | 🔴 critical | finance | 30 | NaturezaSplitCalculator continua usando 0.0 em vez de nil quando o total do mês não é positivo, fazendo o gráfico de natureza exibir 0% para uma categoria com gasto real sempre que outra natureza (ex.: um estorno grande) derruba o total do mês a zero ou negativo. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter continua propagando o sinal de valor do extrato de conta-investimento BTG sob uma suposição de sinal não verificada contra nenhum débito real, sem spec travando esse comportamento. |
| ARCH-004 | 🟡 medium | architecture | 26.67 | De quatro modais financeiros sem cobertura identificados em auditorias anteriores, dois já foram cobertos; ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste — sem mudança desde a última auditoria. |
| ARCH-005 | 🟡 medium | architecture | 18 | De quatro páginas centrais do Wealth OS sem teste de página identificadas em auditorias anteriores, três já foram corrigidas; só portadores.vue continua sem teste de página — sem mudança desde a última auditoria. |
| ARCH-027 | 🟢 low | architecture | 18 | O lint da suíte frontend está limpo de erros, mas mantém 8 warnings recorrentes (v-html potencialmente perigoso em MobileNav e props sem default em quatro componentes) sem mudança desde a última auditoria. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends acumulam dependências de build/dev desatualizadas (incluindo transitivas do próprio Nuxt/Nitro e do toolchain ESLint) com avisos moderate/low que o gate de CI aceita por design, sem nenhum CVE high/critical no momento desta auditoria. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary continuam sem teste de borda para gasto líquido negativo (estorno maior que despesa na mesma categoria no mês). |
| ARCH-031 | 🟢 low | architecture | 13.33 | Vários controllers ainda respondem com o símbolo de status :unprocessable_entity, marcado como deprecated pelo Rack/Rails 8 em favor de :unprocessable_content — confirmado pelos warnings emitidos durante a própria execução da suíte de testes. |
| ARCH-022 | 🟢 low | architecture | 9 | ReimbursementCoverageCard não tem teste e duplica formatação de moeda fora do helper testado (useFormatters), mas o risco é majoritariamente cosmético (drift de formatação), não um bug de cálculo. |
| ARCH-008 | 🟡 medium | architecture | 7.2 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e a maior parte do CSS scoped continuam duplicados quase byte a byte entre os dois arquivos — sem mudança desde a última auditoria. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary diverge da convenção nil já estabelecida em PortfolioService e ReimbursementCoverageCalculator para orçamento sem limite válido, mostrando '0% usado' em vez de sinalizar ausência de limite se algum dado legado tiver amount_limit <= 0. |
| ARCH-014 | 🟢 low | architecture | 4 | O padrão de label de campo (.flbl) já virou classe utilitária global em main.css, resolvendo a maior parte do escopo original deste finding; o que ainda se repete, restrito a dois arquivos, é a regra .form-error declarada de forma idêntica em ModalEditarConta.vue e ModalEditarMembro.vue. |
| ARCH-015 | 🟢 low | architecture | 4 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado — sem mudança desde a última auditoria. |
| ARCH-034 | 🟢 low | architecture | 2 | BankIcon não tem nenhum teste cobrindo a função de slug matching, e a chave 'bb ' no SLUG_MAP deixa passar silenciosamente o caso de instituição digitada exatamente como 'BB' (sem texto depois), que cai no fallback de inicial em vez do ícone do Banco do Brasil — impacto puramente cosmético. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA (15 minutos de validade) continua em cookie legível por JavaScript, e a decisão arquitetural que aceitaria esse risco residual ou migraria para cookie HttpOnly segue sem resolução formal (ADR em proposed/). |
| ARCH-030 | 🟢 low | architecture | 1 | useChartTokens e useCountUp continuam sem nenhum consumidor real no código de produção — composables órfãos mantidos só por auto-import do Nuxt. |
