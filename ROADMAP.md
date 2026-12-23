# Klipper — Roadmap

**Referência de consolidação:** 22/12/2026 · `main` [`2c3fb34`](https://github.com/Borussia80/Klipper/commit/2c3fb345121e68279cf563bb28f98712fa723da2).

Este é o **único roadmap operacional** do monorepo. [README](README.md) apresenta o projeto; [histórico do workflow](docs/history/WORKFLOW.md) cataloga os planos substituídos, auditorias, registros de achados e PRs. Specs, ADRs e protocolos continuam normativos em seus respectivos escopos.

## Sequência de execução

Uma demanda por PR, conforme [processo](CLAUDE-process.md). Antes de implementar, conferir o código e a CI de `main`; aproveitar o existente e só produzir código quando necessário. Concluir o PR atual antes de abrir o próximo.

| Ordem | Entrega | Estado na referência | Critério de encerramento |
|---|---|---|---|
| 1 | Consolidação documental ([#275](https://github.com/Borussia80/Klipper/pull/275)) | Integrada em `4776e88` | Uma fonte de prioridade, arquivos históricos identificados e catálogos sem perda de proveniência; CI e aprovação antes do merge. |
| 2 | UX-10 — rastreabilidade das importações ([#276](https://github.com/Borussia80/Klipper/pull/276)) | Integrada em `e006252` | Lote no `AuditLog` existente (origem, conta, resultado, lançamentos), sem migração; atende FIN-008. Desfazer lote e o modelo `import_batch` (spec 06, I-8a a I-12) seguem em D5. |
| 3 | PR 10 — UX-12, UX-16, PERF-10 | A verificar | Componentes só diante de duplicação concreta, alternativa acessível aos gráficos, medição de assets/PWA. Encerrar sem código quando a evidência justificar. |
| 4 | Documentação e design system | Direção visual aprovada; produção pendente | README de apresentação, arquitetura real, tokens e estados documentados a partir do código; sem reintroduzir roadmaps paralelos. |
| 5 | Migração Nuxt 4 | Prioritária após a trilha de auditoria; PR próprio | Confirmar escopo de cada app e compatibilidades, lockfiles, testes, build, PWA, proxy e deploy. #215 foi encerrado sem merge; #212 é proposta separada do institucional. |
| 6 | Jornada integrada e operação segura | Aceite ainda não comprovado | Desktop, mobile real, teclado, acessibilidade, isolamento entre usuários, lançamento/contas/painel/exportação, backup e restauração. |
| 7 | Evolução financeira e de produto | Reconciliar com código | Respeitar dependências e critérios de domínio abaixo; autorização de produto antes de ampliar escopo. |

**Medições e triagem:** PERF-06/11/12/14 e a reconciliação dos achados automáticos devem ocorrer com dados sintéticos e ambiente apropriado. Não iniciar PR especulativo. Risco financeiro ou de segurança confirmado tem precedência sobre a sequência; registrar evidência e reordenar aqui, sem abrir uma fila concorrente.

## Auditoria UX/UI e performance de dezembro

**23/30 integrados** (14 UX + 9 PERF); integração não equivale a homologação integral. O PR 9d (#273) foi integrado em 22/12/2026, complementa UX-09 e não aumenta a contagem. Evidências de entrega relatadas nos PRs:

| PR integrado | IDs |
|---|---|
| [#252](https://github.com/Borussia80/Klipper/pull/252) | UX-03, 08, 13, 14 |
| [#253](https://github.com/Borussia80/Klipper/pull/253) | PERF-04, 13 |
| [#254](https://github.com/Borussia80/Klipper/pull/254) | UX-01, 02, 06 |
| [#255](https://github.com/Borussia80/Klipper/pull/255) | UX-04, 05, 15 |
| [#256](https://github.com/Borussia80/Klipper/pull/256) | PERF-01 |
| [#258](https://github.com/Borussia80/Klipper/pull/258) | PERF-02, 05 |
| [#262](https://github.com/Borussia80/Klipper/pull/262) | PERF-03, 07, 09 |
| [#265](https://github.com/Borussia80/Klipper/pull/265) | PERF-08 |
| [#267](https://github.com/Borussia80/Klipper/pull/267) | UX-07, 11 |
| [#269](https://github.com/Borussia80/Klipper/pull/269), [#271](https://github.com/Borussia80/Klipper/pull/271), [#273](https://github.com/Borussia80/Klipper/pull/273) | UX-09 |
| [#276](https://github.com/Borussia80/Klipper/pull/276) | UX-10 |

| ID restante | Próxima análise / evidência |
|---|---|
| UX-12 | Duplicação real de componentes/estados (ordem 3). |
| UX-16 | Acessibilidade dos gráficos e alternativa tabular (ordem 3). |
| PERF-06 | Parcial: agregação SQL existente; medir consultas por conta. |
| PERF-10 | Medir assets/PWA (ordem 3). |
| PERF-11 | Medir custo de auditoria nos relatórios em Postgres. |
| PERF-12 | EXPLAIN e volume realista antes de criar índices. |
| PERF-14 | Baseline de produção, sem dados financeiros identificáveis. |

**Segurança das dependências:** a CI de `main` ficou vermelha por avisos novos em `pdf-reader` (2.16.0) e `domutils` (3.2.2). A correção está no [#278](https://github.com/Borussia80/Klipper/pull/278), com precedência sobre a ordem 3, e fecha com merge e CI da main. O `overrides` de `domutils` nos dois frontends é temporário: remover quando a árvore do Nuxt resolver `domutils` 4.1.0 ou superior sem ele, com auditoria e build verdes.

**Homologação pendente do `pdf-reader` 2.17.0:** o #278 foi validado só com PDFs sintéticos. Quando houver acesso aos extratos reais, rodar as specs com PDF real (12 puladas na CI) e reimportar um extrato já importado de cada banco, inclusive Santander, que não tem spec com PDF real; esperado: nenhum lançamento novo.

**Initializer do `pdf-reader` temporário** (`apps/klipper-api/config/initializers/pdf_reader.rb`): remover quando a homologação com PDFs reais mostrar as mesmas descrições sem ele, ou quando a identidade dos lançamentos já importados e o reconhecimento dos layouts do Itaú deixarem de depender dos espaços. Reavaliar a cada atualização da gem, porque ele usa um método interno.

A atualização de dependências [#260](https://github.com/Borussia80/Klipper/pull/260) substituiu #209 (`ipx` 4.1.0); não é um dos 30 itens. Evidência informada para #271: 602 testes Vitest, RSpec e CI obrigatória verdes; deploy frontend Vercel e backend Render. A CI de aplicação não valida automaticamente a geração dos relatórios de auditoria.

### Privacidade da busca — acompanhamento após #273

O termo passou ao cabeçalho `X-Search`, com validação e filtro de logs Rails; a URL não carrega mais o termo. O PR registrou 606 testes Vitest, validação do proxy em build de produção com API simulada e CI verde; os deployments foram informados como concluídos. Permanecem riscos residuais: logs internos de Vercel, Render e Cloudflare podem registrar o cabeçalho; logs SQL do PostgreSQL podem conter o termo escapado; URLs antigas do #271 podem persistir até expirar a retenção. A publicação separada do frontend/backend admite janela transitória de filtro ignorado pela API.

**Aceite operacional pendente:** executar busca autenticada em produção com marcador fictício único (sem dados pessoais), conferir logs acessíveis e políticas de retenção, registrar superfícies não verificáveis. Não declarar ausência de exposição sem evidência; se houver vazamento comprovado, priorizar correção mínima. Não recontar UX-09.

## Domínio, operação e produto

Status anteriores são hipóteses a reconciliar, não uma declaração de conformidade. As dependências aprovadas permanecem no [plano de domínio](docs/domain-research/05-plano-implementacao.md) e nas [specs](docs/domain-research/03-specs/). D1 precede D0; módulo P somente após D1–D8 e os cenários P0. O plano de UX preserva os [critérios das jornadas](docs/ux-research/06-plano-implementacao.md), subordinados ao domínio.

| Frente | Situação / evidência necessária |
|---|---|
| D0–D3 | Núcleo financeiro integrado parcialmente (#181); verificar saldo, correção, transferência e estorno. C-4: validar recusa de lançamento manual anterior à abertura e aviso de importação (saldo/histórico corrigidos no #203). |
| D4 | Cartão, fatura, vencimento, parcelas; verificar critérios e dependências de painel. |
| D5 | Importação e conciliação: CSV/PDF existentes; validar idempotência, mapeamento e desfazer; relacionar UX-10. |
| D6–D8 | Recorrência, regras de categorização e orçamento/ritmo; verificar implementação. |
| Módulo P | Patrimônio, preço, desempenho e projeção; após D1–D8. |
| Kakebo | [Spec](docs/KAKEBO.md); persistência do ciclo mensal a verificar. |
| Domínios financeiros | [ADR 007](docs/adrs/proposed/ADR-2026-11-19-007.md), proposta; orçamento em modo limite. |
| C-17 | [Recursos livres](docs/domain-research/03-specs/02-contas-saldos-patrimonio.md), depende de D2/D4. |
| Provisionamento | [Spec 21](docs/domain-research/03-specs/21-provisionamento-voluntario.md), depende de C-17/D4. |
| Receita futura | [Spec 22](docs/domain-research/03-specs/22-comprometimento-da-receita-futura.md), depende de D4 e specs 05/19/21. |
| Operação segura | [Alfa](docs/alpha/01-operacao-segura.md) e [acesso mobile](docs/alpha/03-acesso-mobile.md): não declarar liberação sem validação no aparelho e restauração comprovada. A falha de configuração de backup de novembro é evidência histórica, não estado atual confirmado. |
| Dívida e segurança | Reconciliar IDs históricos e `reports/registry/findings.json` com o código/PRs atualizados; deduplicar por causa, registrar resolução com evidência. |

## Reconciliação de demandas herdadas

As seguintes verificações migram para as frentes acima, sem duplicar IDs nem presumir que achados antigos ainda existem. Não iniciar uma frente adicional só por constar nesta tabela.

| IDs de origem | Destino e critério de revalidação |
|---|---|
| UX-R1/R4 | PR 10 (UX-12): verificar duplicação e estados carregando/vazio/erro/sessão/offline; nenhuma ausência de dado apresentada como zero. |
| UX-R2/R6 | Homologação (ordem 6): contraste sobre fundo real, débito/crédito sem depender de cor, labels, erro anunciado e retorno de foco de modal; apresentar evidência e corrigir apenas falhas reproduzíveis. |
| UX-R3 | Integrado historicamente: rótulos Entradas/Saídas; conferir regressão na jornada. |
| UX-R5 | Homologação: tarefa completa em 320/375/414 px e aparelho real (criar, editar, excluir em lote, importar/confirmar PDF, navegar relatórios), inclusive teclado virtual. |
| UX-R7 | Homologação: confirmar invalidação após mutação e consistência entre telas do mesmo recurso; sem abstração nova sem falha. |
| UR-1/2/5 | Entregas históricas #109/#111/#113: conferir mês vazio com histórico, exigência de conta de importação e ações rápidas na jornada; UR-2 também integra aceite de UX-10. |
| UR-3 | D5/D7: medir acerto de categorização com amostra sintética representativa, definir meta antes de mudar regras locais; não adotar ML por hipótese. |
| UR-4/6 | Homologação do cadastro: confirmação e próximo passo real, sessão e progresso baseados nos dados; #267 corrigiu promessas do onboarding. Revalidar rotas antes de propor remoções. |
| UR-7 | D4: manter cartão como conta e conferir ciclo de fatura, limite e vencimento, conforme regras de domínio vigentes. |
| Lacunas 1/1.5, 2/3/5 | Implementações históricas: validar PDF/dedupe em D5; portador, natureza e ranking de dívida na evolução de domínio, sem recriar o existente. |
| Lacunas 6/7 | Módulo P: runway/projeção e avaliação de carteira dependem de dados confiáveis; verificar specs 12/18. |
| Bugs históricos | Investimentos: valor calculado e variação não inventada; orçamento: diferenciar sem limite de 0%; configurações: tokens definidos. Revalidar no PR 10/homologação conforme escopo. Alerta de reembolso: não ampliar o fluxo recusado; se ainda exibido, distinguir janela e mês. |
| Lacuna 4 | Não reabrir fluxo operacional de reembolsos; preservar regras existentes e decisão de produto. |
| OBS-1, FIN-1–3, UX-1–5, SEC-01–25; C1–C3, A1–A6, M1–M6, B1–B3 | Triagem de dívida/segurança: reconciliar com código, evidência e registro automatizado; elevar somente achado confirmado, preservando disposição histórica. |

**Fora do escopo atual:** fluxo operacional de reembolsos de saúde (Gestor-Reembolsos), tema claro, envelope completo. Preservar as decisões de produto até nova autorização.

## Governança

- Decisões explícitas do usuário, ADRs aceitos e specs normativas prevalecem sobre propostas históricas. Este arquivo determina a prioridade operacional; não altera regras financeiras, licenças ou clean-room.
- Toda entrada nova precisa de ID/origem, problema demonstrável, critério de aceite e evidência de fechamento (PR, teste, medição ou justificativa de não intervenção).
- Relatórios automáticos são evidência, não ordem de execução. Não editar manualmente arquivos gerados. Catalogar novos IDs, revalidar os antigos e relacionar achados coincidentes a uma única demanda.
- Após cada entrega e antes da próxima demanda, o agente responsável pela triagem compara os PRs de relatório com o commit de origem e o registro integrado. Preserva achados únicos (ID, commit, evidência, status e link) e propõe integrar o relatório mais recente e completo que não sobrescreva histórico. Com aprovação do mantenedor, encerra os substituídos/duplicados com comentário que referencia o relatório preservado; não fecha um PR com evidência exclusiva ainda não catalogada, nem força merge de relatório antigo. Relatórios incompletos ficam identificados como tal. A contagem de PRs não mede dívida funcional.
- O scan estático de 21/12 está vinculado ao [#264](https://github.com/Borussia80/Klipper/pull/264); catalogado, não integrado. Integrar o artefato em sua demanda própria após revisão, sem tratar zero achados reportáveis como garantia de segurança.
- Ao encerrar uma frente, atualizar este roadmap e preservar seus vínculos no [histórico do workflow](docs/history/WORKFLOW.md). Não criar um segundo roadmap.
