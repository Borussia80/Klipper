# Relatório de auditoria — Klipper

> Gerado automaticamente por `render-report.mjs`. Não editar manualmente.

**Trigger:** workflow_run · **Branch:** main · **Commit:** `eb810cf81c18867228004c24e5d7918e4c1380a0` · **Modo:** fast

## Seções

| Seção | Risco |
|---|---|
| Arquitetura | medium |
| Domínio financeiro | critical |
| Segurança | medium |

## Findings priorizados (RICE)

| ID | Severidade | Categoria | Prioridade | Descrição |
|---|---|---|---|---|
| SEC-007 | 🟡 medium | security | 450 | Valor e descrição de lançamentos financeiros e o CPF mascarado do titular não estão na lista de filter_parameters e saem em texto claro no log de cada requisição em produção (stdout do Render). |
| ARCH-016 | 🟠 high | architecture | 360 | O middleware global de autenticação da SPA — que decide se uma rota é pública, dispara o refresh de token e redireciona para /login ou /dashboard — não tem nenhum teste direto; a suíte atual só o atravessa incidentalmente, e com o refresh forçado a falhar de propósito, nunca afirmando seu comportamento real. apps/klipper-web/plugins/auth.ts (hidratação de sessão no boot) tem a mesma lacuna, em menor grau. |
| ARCH-011 | 🟠 high | architecture | 112 | useModal (roteamento de todo modal financeiro do app) e useToast (todo feedback ao usuário) continuam sem nenhum teste direto — open()/close()/reset de payload e o auto-dismiss via setTimeout só são exercitados incidentalmente através de mocks em testes de componentes individuais. Sem mudança desde a última auditoria. |
| ARCH-017 | 🟡 medium | architecture | 83.33 | A geração da política de Content-Security-Policy e a injeção de nonce via regex no HTML renderizado não têm nenhuma cobertura de teste; uma regressão no regex de injeção ou na lógica de connect-src por ambiente passaria despercebida até produção. |
| ARCH-004 | 🟡 medium | architecture | 72 | De quatro modais financeiros sem nenhuma cobertura identificados na auditoria anterior, dois (ModalNovaConta, ModalEditarCartao) já ganharam teste de montagem; ModalNovoMembro e ModalEditarReembolso continuam sem nenhum teste. ModalMount.vue também não tem teste, mas é só um dispatcher condicional sem lógica própria — risco residual bem menor que os outros dois. |
| SEC-008 | 🟡 medium | security | 72 | Trocar e-mail, trocar senha e excluir a conta exigem apenas current_password sem qualquer limite de tentativas, ao contrário de sign_in/sign_up/password_resets. |
| ARCH-009 | 🟡 medium | architecture | 56 | O composable de focus trap compartilhado por todos os modais do app (Escape para fechar, Tab/Shift+Tab no limite da lista focável, restauração de foco ao gatilho) continua sem nenhuma cobertura de teste, direta ou indireta — sem mudança desde a última auditoria. |
| SEC-009 | 🟢 low | security | 45 | POST /api/v1/auth/refresh não tem nenhum rate limiting, ao contrário das demais rotas públicas de autenticação. |
| FIN-008 | 🟡 medium | finance | 42 | Uma transação importada via CSV/PDF não pode ser rastreada de volta ao seu arquivo/lote de origem em nenhuma tela depois que o import é concluído, quebrando o requisito de rastreabilidade da seção financeira. |
| FIN-011 | 🔴 critical | finance | 30 | NaturezaSplitCalculator repete, sem correção, a mesma classe de bug que FIN-007 já corrigiu em PortfolioService#allocation: usa 0.0 em vez de nil quando a base da proporção não é positiva, apagando sinal real de gasto do gráfico do dashboard sempre que um estorno grande zera ou inverte o total do mês. |
| FIN-005 | 🔴 critical | finance | 28 | BtgExtratoAdapter propaga o sinal da coluna 'Movimentação R$' do extrato BTG sob uma suposição documentada como não verificada contra nenhum débito real, e nenhum teste trava esse sinal — violação direta da regra de cálculo financeiro sem cobertura de borda, com risco de inverter débitos silenciosamente em qualquer importação futura de extrato BTG com saque/pagamento. |
| ARCH-005 | 🟡 medium | architecture | 24 | De quatro páginas centrais do Wealth OS sem nenhum teste de página identificadas na auditoria anterior, três (dashboard, contas, orçamento) já foram corrigidas; só portadores.vue continua sem teste de página. |
| ARCH-013 | 🟡 medium | architecture | 22.5 | A lógica de sinal buy/sell (documentada no próprio arquivo como causa do bug real FIN-002 quando duplicada) continua com uma terceira reimplementação em sufficient_quantity_for_sell, fora do teste de paridade existente entre signed_cost e signed_cost_sql — uma mudança na regra de sinal pode divergir silenciosamente na validação de venda sem que esse teste acuse. Sem mudança desde a última auditoria. |
| SEC-003 | 🟢 low | security | 18 | Ambos os frontends continuam com dependências moderate/low desatualizadas — incluindo o próprio Nuxt (nitro-server), dependência direta de produção que processa as routeRules do proxy /api/** — e o gate de CI aceita isso por design. |
| FIN-012 | 🟡 medium | finance | 16 | spent, remaining e pct_used de BudgetEngine#summary não têm teste de borda para o caso de gasto líquido negativo (estorno maior que despesa na mesma categoria no mês), deixando o comportamento resultante (remaining acima do limite alocado, pct_used negativo) sem documentação nem proteção contra regressão. |
| ARCH-008 | 🟡 medium | architecture | 9.6 | ModalNovoLancamento e ModalEditarLancamento compartilham a lógica de formulário via useLancamentoForm, mas o template de apresentação e o CSS scoped inteiro continuam duplicados quase byte a byte entre os dois arquivos — sem mudança desde a última auditoria. |
| ARCH-014 | 🟡 medium | architecture | 9 | O padrão visual de campo (label, wrapper, mensagem de erro) é reimplementado em CSS scoped duplicado em múltiplos modais de entidade fora do par de lançamento, então qualquer ajuste visual precisa ser replicado manualmente em cada arquivo e tende a divergir — sem mudança desde a última auditoria. |
| ARCH-018 | 🟢 low | architecture | 8 | useCountUp e useChartTokens são composables completos, com lógica própria não trivial, que não são chamados em nenhum lugar do app — código morto sem nenhum consumidor. |
| ARCH-015 | 🟢 low | architecture | 6 | A regra 'occurred_on não pode ser futuro' está duplicada verbatim entre Transaction e Investment em vez de viver num concern compartilhado — sem mudança desde a última auditoria. |
| FIN-013 | 🟡 medium | finance | 6 | A assinatura de NetWorthSnapshotService promete 'patrimônio em at', mas a implementação sempre calcula com saldos/posições de hoje; uma chamada futura com data passada sobrescreveria silenciosamente um snapshot histórico com dados atuais, sem erro nem aviso. |
| SEC-005 | 🟢 low | security | 6 | PATCH /api/v1/password_resets/:token — a redenção do token de reset de senha, única rota de autenticação pública sem exigir sessão prévia — continua sem rate limiting, ao contrário de sign_in, sign_up e da criação do próprio reset. |
| FIN-010 | 🟡 medium | finance | 4.5 | BudgetEngine#summary usa 0.0 para 'sem base de cálculo' em pct_used, enquanto outros dois calculators financeiros já adotaram nil para o mesmo caso; dado legado ou edição direta na base ainda produziria um card de orçamento mostrando '0% usado' em vez de sinalizar ausência de limite. |
| SEC-006 | 🟢 low | security | 2 | O access token da SPA (15 min de validade) permanece exposto a JavaScript via cookie não-httpOnly, tornando-o exfiltrável por qualquer XSS no front. |
