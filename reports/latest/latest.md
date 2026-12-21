# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `58266c37f4ca38e2394ae5ad658c0b2f2e817ea8` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | high |
| Domínio financeiro | critical |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-016 | 🟠 high | architecture | 210 | login.vue é o único ponto de entrada de autenticação e criação de conta de todo o app, com lógica real de alternância de modo e validação, e não tem nenhum teste de página — ao contrário dos fluxos vizinhos (esqueci/redefinir senha), que já são cobertos. |
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — sem mudança desde a última auditoria. |
| SEC-007 | 🟢 low | security | 90 | O endpoint de atualização de perfil aceita `own_cpf_mask` (fragmento do CPF) e o Rails o grava sem filtro na linha `Parameters:` do log de toda requisição a /api/v1/users/me, porque a allowlist de filter_parameters não cobre nenhum termo que capture `cpf`. |
| ARCH-004 | 🟡 medium | architecture | 72 | Sem mudança desde a última auditoria: ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste de montagem. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV ou PDF não pode ser rastreada de volta ao arquivo/lote que a originou em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade descrito em finance.md (import de CSV/PDF ou lançamento manual sem perda de referência). |
| FIN-011 | 🔴 critical | finance | 30 | NaturezaSplitCalculator zera o pct de TODAS as naturezas sempre que o total do mês não é positivo, mesmo que uma natureza específica tenha gasto real diferente de zero (ex: estorno grande numa natureza supera os débitos de outra), repetindo sem correção a mesma classe de dado inventado que PortfolioService#allocation já corrigiu (comentário em portfolio_service.rb:16-21, que cita explicitamente esse defeito e usa nil em vez de 0.0 para 'porcentagem sobre base zero ou negativa não existe'). |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal bruto da coluna 'Movimentação R$' como o sinal do lançamento sem ter sido validado contra nenhum débito real, e a suíte de testes só cobre créditos — é um cálculo financeiro (determinação de débito vs. crédito via sinal) sem cobertura da sua própria borda principal, a mesma classe de risco que a Regra de Ouro trata como crítica por padrão. |
| ARCH-005 | 🟡 medium | architecture | 24 | Sem mudança desde a última auditoria: de quatro páginas centrais do Wealth OS identificadas, só portadores.vue continua sem teste de página. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell — causa documentada do bug real FIN-002 quando duplicada — continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql. Sem mudança desde a última auditoria. |
| ARCH-009 | 🟢 low | architecture | 22.5 | Melhorou desde a última auditoria: Escape para fechar e restauração de foco ao gatilho já são testados em BaseModal.test.ts. O ciclo de Tab/Shift+Tab no limite da lista focável — a outra metade do comportamento do composable compartilhado por todos os modais — continua sem nenhuma cobertura, direta ou indireta. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e o CSS scoped continuam duplicados em grande parte — a divergência entre os dois cresceu um pouco (fluxo de descarte de rascunho só existe no modal de criação) em vez de convergir para um componente comum. |
| ARCH-014 | 🟡 medium | architecture | 9 | Sem mudança desde a última auditoria: o padrão visual de campo (wrapper de select, caret, mensagem de erro) continua reimplementado em CSS scoped duplicado entre modais de entidades diferentes, em vez de viver num componente ou classe utilitária compartilhada. |
| ARCH-006 | 🟢 low | architecture | 8 | Reabriu parcialmente: a extração desenhada em ADR-2026-09-16-001.md foi aplicada à maioria das actions de ReportsController, mas data_health e net_worth continuam agregando dados inline no controller em vez de delegar a um Calculator, misturando os dois padrões no mesmo arquivo — agora numa superfície bem menor que antes. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado. Sem mudança desde a última auditoria. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at' (inclusive citando o ADR-2026-09-17-004 no próprio comentário), mas a implementação sempre calcula com saldos/posições de hoje; o risco é documentado pelo próprio autor e não é acionado pelo único agendamento existente (sempre `Date.current`), mas uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a redenção do token de reset de senha, única rota de autenticação pública sem exigir token válido previamente — continua sem qualquer rate limiting, ao contrário de sign_in, sign_up e da criação do próprio reset. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em outros dois calculators financeiros para a mesma situação; a validação do model impede amount_limit <= 0 no fluxo normal de criação, mas dado legado ou edição direta na base ainda produziria um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA permanece exposto a JavaScript via cookie não-httpOnly, em contraste com o refresh token (httpOnly), e o ADR-2026-09-17-003 que deveria formalizar essa decisão arquitetural segue sem resolução. |
