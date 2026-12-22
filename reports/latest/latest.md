# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `4776e88b8dd09cd203b55a88df14108db3de2c53` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | high |
| Domínio financeiro | critical |
| Segurança | low |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| ARCH-016 | 🔴 critical | architecture | 196 | BudgetCategoryCard calcula sozinho, no cliente, o status de estouro de orçamento e o valor do overshoot a partir de limiares fixos (80%/100%), sem nenhum teste direto ou indireto cobrindo essa lógica — violação direta da regra de ouro do projeto (cálculo financeiro sem teste). |
| ARCH-011 | 🟠 high | architecture | 168 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto, sem mudança desde a última auditoria. |
| ARCH-009 | 🟡 medium | architecture | 72 | BaseModal ganhou cobertura de Escape e de restauração de foco desde a última auditoria, mas o wrap de Tab/Shift+Tab no limite da lista focável em useFocusTrap continua sem nenhum teste. |
| ARCH-004 | 🟡 medium | architecture | 62.5 | ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste de montagem, direto ou indireto, sem mudança desde a última auditoria. |
| ARCH-005 | 🟡 medium | architecture | 62.5 | De quatro páginas centrais do Wealth OS sem teste identificadas na auditoria anterior, só portadores.vue continua sem teste de página. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| ARCH-013 | 🟡 medium | architecture | 40 | A lógica de sinal buy/sell, já responsável pelo bug real FIN-002 quando duplicada, segue com uma terceira reimplementação em sufficient_quantity_for_sell fora do teste de paridade existente, sem mudança desde a última auditoria. |
| FIN-011 | 🔴 critical | finance | 30 | NaturezaSplitCalculator continua zerando o pct de todas as naturezas quando o total do mês não é positivo, mesmo havendo gasto real nalguma natureza, repetindo sem correção a mesma classe de bug que PortfolioService#allocation já corrigiu (FIN-007). |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal de débito/crédito do extrato de conta investimento BTG sob uma suposição documentada como não verificada contra nenhum débito real, e nenhum teste trava esse sinal — o output alimenta relatórios de patrimônio sem revisão. |
| ARCH-014 | 🟡 medium | architecture | 25 | O padrão visual de campo (wrapper, select customizado, mensagem de erro) segue reimplementado em CSS scoped duplicado em múltiplos modais de entidade, sem mudança desde a última auditoria. |
| SEC-007 | 🟡 medium | security | 21.6 | A proteção contra DNS rebinding/Host header attack (L7 da auditoria 2026-07-29, aparentemente remediada) depende inteiramente de uma variável de ambiente externa ser configurada manualmente no painel do Render; se `RAILS_ALLOWED_HOSTS` estiver ausente, vazia ou mal preenchida, o Rails volta silenciosamente ao estado totalmente aberto (`config.hosts` vazio = middleware inerte), sem qualquer sinal de alerta na aplicação. |
| ARCH-008 | 🟡 medium | architecture | 20 | ModalNovoLancamento e ModalEditarLancamento continuam compartilhando a lógica via useLancamentoForm, mas o template de apresentação e o CSS scoped seguem majoritariamente duplicados entre os dois arquivos, sem mudança desde a última auditoria. |
| ARCH-017 | 🟢 low | architecture | 18 | O lint do frontend está limpo de erros, mas acumula 8 warnings de higiene (v-html sem sanitização declarada e props sem valor padrão) sem solução. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas (destaque para o próprio `nuxt`, mitigado pelo SPA rodar com `ssr: false`), e o gate de CI aceita por design ao só bloquear high/critical. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês). |
| ARCH-015 | 🟢 low | architecture | 9 | A regra 'occurred_on não pode ser futuro' segue duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado, sem mudança desde a última auditoria. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje; uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais. |
| SEC-005 | 🟢 low | security | 6 | A redenção do token de reset de senha (`PATCH /api/v1/password_resets/:token`), única rota de autenticação pública que aceita um segredo sem exigir token válido previamente, continua sem qualquer rate limiting — permite tentativa de força bruta do token sem limite de tentativas por IP. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary ainda usa 0.0 para 'sem base de cálculo' em pct_used, divergindo da convenção nil já adotada em dois outros calculators financeiros para a mesma situação. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA fica exposto a JavaScript via cookie não-`httpOnly` — diferente do refresh token, que é `httpOnly` — e a decisão arquitetural sobre aceitar esse risco residual (ADR-2026-09-17-003) ainda não foi formalmente resolvida. |
