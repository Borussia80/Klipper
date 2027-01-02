# Klipper — Roadmap

**Referência:** 26/12/2026 · `main` [`219bc07`](https://github.com/Borussia80/Klipper/commit/219bc074727c53e773019694f1c62e0e215d88b9).

Este é o **único roadmap operacional** do monorepo. [README](README.md) apresenta o projeto; [histórico do workflow](docs/history/WORKFLOW.md) cataloga os planos substituídos, auditorias, registros de achados e PRs. Specs, ADRs e protocolos continuam normativos em seus respectivos escopos.

## Direcionamento estratégico

Primeiro confiança (dados seguros, recuperáveis e corretos), depois simplicidade, depois aparência e velocidade, e só então funcionalidade nova.

- **Método:** Ponytail Ultra em toda demanda, conforme o [processo](CLAUDE-process.md).
- **Preservar:** Rails, PostgreSQL, identidade visual e funcionalidades existentes.
- **Frontend e infraestrutura:** nenhuma migração é automática. O destino do frontend está decidido no [ADR 010](docs/adrs/ADR-2026-12-23-010.md) e só é executado na etapa 5; a infraestrutura sai da [etapa 4](#etapa-4--decisão-de-frontend-e-infraestrutura).
- **Capacitor:** compatibilidade futura é critério de avaliação; não implementar agora.
- **Gestão por evidências:** nenhuma etapa tem prazo de calendário. O avanço depende de critérios de aceite e resultados verificáveis:
  - *critério comprovado:* encerrar e avançar na sequência;
  - *falha corrigível:* corrigir a causa-raiz e repetir a validação;
  - *complexidade desproporcional ao benefício:* reavaliar a solução;
  - *risco grave de segurança ou financeiro confirmado:* tem precedência sobre a sequência;
  - *impossibilidade comprovada de preservar integridade financeira, segurança ou paridade funcional:* rejeitar a mudança.

## Sequência de execução

Uma demanda por PR, conforme [processo](CLAUDE-process.md). Antes de implementar, conferir o código e a CI de `main`; aproveitar o existente e só produzir código quando necessário. Concluir o PR atual antes de abrir o próximo. Uma etapa pode ter vários PRs ou nenhum, se a evidência mostrar que já está atendida. A ordem anterior e sua correspondência estão no [histórico](docs/history/WORKFLOW.md#sequência-de-execução-substituída-em-22122026).

| Etapa | Escopo | Estado | Critério de encerramento |
|---|---|---|---|
| 0 | Recuperação da CI ([#278](https://github.com/Borussia80/Klipper/pull/278)) | Concluída em `513f1e7` | CI da `main` verde e deployments de API e web confirmados. |
| 1 | Reconciliação dos relatórios acumulados | Concluída em 23/12 (#287, #288, #290); #261, #266 e #274 seguem abertos pelos ADRs exclusivos | Cada achado com causa, evidência e destino no [histórico](docs/history/WORKFLOW.md#reconciliação-por-causa-raiz-23122026); PRs substituídos encerrados com aprovação. |
| 2 | Segurança, privacidade e recuperação de dados | Em andamento | Itens da [etapa 2](#etapa-2--segurança-privacidade-e-recuperação) resolvidos ou aceitos com justificativa. Backup diário e restauração comprovada são requisitos para a operação definitiva, não para o desenvolvimento. |
| 3 | Integridade do motor financeiro | A iniciar | D0–D8 verificados contra as specs com cenários sintéticos; idempotência da importação; achados FIN reconciliados; correção só com falha reproduzida. |
| 4 | Diagnóstico arquitetural e baseline de performance | Frontend decidido em 23/12 ([ADR 010](docs/adrs/ADR-2026-12-23-010.md)); infraestrutura e medições a iniciar | ADR com a decisão de infraestrutura; achados ARCH reconciliados; medições de PERF-06/10/11/12/14 registradas, sem otimizar. |
| 5 | Simplificação arquitetural aprovada | Depende da 4 | Só o que o ADR aceito autorizar, em PRs reversíveis, sem perda funcional ou visual. |
| 6 | Consolidação de UX/UI e Design System | Direção visual aprovada | UX-12 e UX-16; tokens e estados documentados a partir do código; componentes só diante de duplicação concreta. |
| 7 | Otimização de performance comprovada | Depende da 4 | Só gargalos medidos na etapa 4, com antes e depois. |
| 8 | Documentação definitiva e README | Depende da 5 e da 6 | README de apresentação e arquitetura real; sem reintroduzir roadmaps paralelos. |
| 9 | Homologação integral | Aceite ainda não comprovado | Itens da [etapa 9](#etapa-9--homologação-integral) com evidência. |
| 10 | Evolução funcional | Reconciliar com código | Respeitar dependências e critérios de domínio abaixo; autorização de produto antes de ampliar escopo. |

**Medições e triagem:** PERF-06/10/11/12/14 e a reconciliação dos achados automáticos devem ocorrer com dados sintéticos e ambiente apropriado. Não iniciar PR especulativo. Risco financeiro ou de segurança confirmado tem precedência sobre a sequência; registrar evidência e reordenar aqui, sem abrir uma fila concorrente.

### Etapa 2 — segurança, privacidade e recuperação

| Item | Evidência / critério |
|---|---|
| Backup e restauração | **Não é P0:** o Klipper está em desenvolvimento e homologação, e dados descartáveis ou reproduzíveis não justificam infraestrutura permanente. **Requisitos para a operação definitiva**, conforme a [operação segura](docs/alpha/01-operacao-segura.md): cópia diária, retenção mínima de 30 dias e restauração testada em banco isolado. **Até lá:** backup preventivo antes de intervenção destrutiva, quando houver dados relevantes a preservar. Preservar `scripts/backup/create-encrypted-backup.sh` (`pg_dump` com criptografia age). Estado em 22/12: `main` sem backup automático desde 08/12 (`92a62da`), workflow descontinuado no [#245](https://github.com/Borussia80/Klipper/pull/245); o Neon guarda 6 horas de histórico. |
| Log de parâmetros | **SEC-007 corrigido no [#296](https://github.com/Borussia80/Klipper/pull/296).** O escopo passou de 3 campos para todos os dados pessoais e financeiros recebidos pela API, com o filtro nativo do Rails, inclusive aninhados e no SQL em nível `debug`. Evidência: 14 testes falharam antes da correção e passaram depois. Um teste percorre as colunas decimais de todas as tabelas, para que um valor novo não escape; campo novo de texto exige inclusão manual. Limitações [abaixo](#limitações-do-filtro-de-logs-sec-007). |
| Limite de tentativas | **SEC-005 corrigido:** troca de senha, troca de e-mail e exclusão de conta somam 5 tentativas por usuário em 15 minutos; `auth/refresh`, 30 por minuto; uso do link de redefinição, 20 por minuto. Os dois últimos contam por usuário quando o token é válido e por IP quando não é. **Login, cadastro e pedido de redefinição (SEC-08):** 20 por minuto por IP, somando os três; o login tem também 5 por minuto por e-mail. Todos usam o `rate_limit` do Rails; o `rack-attack` saiu. **Pendente:** o IP pode ser o de um proxy, comum a vários usuários; avaliar como identificar o cliente. |
| Autenticação da SPA | **Testes diretos** de `login.vue` (ARCH-017), `auth.global` (ARCH-028) e nonce do CSP (ARCH-029). |
| Agentes de auditoria | Leem o repositório com Bash e token de escrita. Reduzir a permissão. |
| Recuperação de senha | **API e telas corrigidas:** resposta igual para conta existente ou não, com o envio fora da requisição; pedido pendente descartado se a senha mudar ou a conta for removida; uso único também em requisições simultâneas. **Token fora das URLs:** o link usa `#token=` e a chamada, o corpo (etapas 1 e 2). Links e telas antigos ainda funcionam e expõem o token. **Etapa 3, limpeza:** remover a rota `PATCH password_resets/:token` e a leitura de `?token=` só quando a etapa 2 estiver no ar no Render há mais de 30 minutos (último link antigo vencido), o app instalado em cada aparelho tiver sido aberto na versão nova e o log do Render passar 7 dias sem `PATCH` com token no caminho. **Contagem dos 7 dias iniciada em 26/12/2026, às 21h45 de Brasília,** com a etapa 2 ([#303](https://github.com/Borussia80/Klipper/pull/303), `0f45095`) no ar no Render e na Vercel. Termina em 02/01/2027, às 21h45, e recomeça a cada uso da rota antiga. Rever até 31/01/2027. **Operacional:** escolher o SMTP, cadastrar as variáveis `SMTP_*` no Render e validar a entrega real. |
| Itens baixos | Cabeçalhos da SPA; SEC-013. |
| Tela vazia antes do login | **Correção no [#314](https://github.com/Borussia80/Klipper/pull/314), em rascunho; não é condição para o lançamento da quebec.** A tela de entrada aparece sem esperar a API. Falta: testar em celular físico, com leitor de tela e com a API real dormindo; mostrar um aviso quando a recuperação da sessão falha (hoje cai no login sem explicar); rever o tempo limite do cadastro com a API dormindo; e decidir se `restoring` volta a `null` (observação de baixa gravidade da revisão). Critério: cada ponto com evidência no PR ou aceito com justificativa. |
| Avisos de dependência de janeiro | `js-yaml` ([GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j), alta) e `msgpack` 1.8.7 ([GHSA-vqmj-5m9p-qq9h](https://github.com/advisories/GHSA-vqmj-5m9p-qq9h), média) deixam `npm audit` e `Bundler audit` vermelhos na `main` e no #314. Corrigir em PR próprio, antes do #314. Critério: as duas verificações verdes. |
| Privacidade da busca | [Aceite operacional pendente](#privacidade-da-busca--acompanhamento-após-273) do #273. |
| Isolamento entre usuários | **Verificado com duas contas fictícias** (`isolation_spec.rb`): toda rota com id, referências no corpo, transferências (ARCH-016), importação, relatórios e exportação. No app, entrar e sair recarregam a página, para os dados de uma conta não ficarem na memória da aba. Se outra pessoa entra em outra aba do mesmo navegador, a aba antiga recarrega e não envia nada com o token dela. **Não verificado:** registros antigos cruzados no banco de produção. |
| Projeto Supabase legado | Provedor confirmado em 26/12: a produção usa o Neon ([evidências](docs/history/WORKFLOW.md#supabase-preview)). Falta desvincular a integração do GitHub no painel do Supabase e verificar se o projeto guarda dados pessoais ou financeiros. Até lá, tratar como se guardasse. Nenhuma exclusão sem autorização. |
| Nuxt 3 sem suporte | [Fim da vida em 31/07/2026](https://nuxt.com/docs/3.x/community/roadmap): não recebe mais correção de segurança. Destino definido no [ADR 010](docs/adrs/ADR-2026-12-23-010.md). Até a etapa 5, falha sem correção para a 3.x tem precedência sobre a sequência. |
| Dependências abertas | #295, #249, #244: avaliar por segurança. O #295 substituiu o #250, fechado pelo Dependabot após o #294, e traz 7 atualizações da API, entre elas `pg`, `puma` e `jwt`. A comparar com o #250 e avaliar; nenhuma foi descartada. As ligadas ao Nuxt (#242, #214, #212, #210) aguardam a etapa 4. |

#### Limitações do filtro de logs (SEC-007)

O filtro age pelo nome do parâmetro. Não cobre:

- **Mensagens de exceção em jobs:** o Active Job grava a mensagem original se um job falhar por inteiro. Nas requisições, o log traz só a classe e a origem do erro.
- **SQL em `debug`:** só valores enviados como bind são filtrados; texto embutido na consulta aparece. A busca de transações usa bind. Com `prepared_statements=false` na `DATABASE_URL`, o Rails embute todos os valores no texto e nenhum é filtrado. **Não usar `RAILS_LOG_LEVEL=debug` em produção.**
- **Atualização do Rails:** corpo malformado, exceções e e-mail dependem de métodos internos substituídos em `log_privacy.rb`. Os testes acusam uma mudança.
- **Tarefas `rake` manuais:** imprimem valores no terminal de quem as executa, de propósito.
- **Neon:** guarda 30 dias de logs, segundo a [documentação](https://neon.com/docs/introduction/monitor-logs) (recurso em beta; pode mudar). Em 26/12, o banco de produção não gravava consultas nem parâmetros, e os erros saíam sem o `DETAIL`, que traz os valores da linha. A frase principal de um erro ainda pode citar um valor. Não confundir com as 6 horas de histórico para restauração.
- **Fora do Rails:** logs da Vercel e da Cloudflare, e o que o Render já gravou antes da correção, até expirar a retenção.

### Etapa 4 — decisão de frontend e infraestrutura

São duas decisões independentes. O resultado é um ADR com recomendação, custo, riscos e reversão, submetido à aprovação. **Frontend:** decidido. O [ADR 010](docs/adrs/ADR-2026-12-23-010.md) foi aceito em 23/12, com a Porta 1 aprovada após duas rodadas de prova: Vue 3 com Vite. A migração fica na etapa 5, e a troca em produção depende da Porta 2, com as condições listadas no ADR. **Infraestrutura:** nenhuma alternativa escolhida.

**Fatos verificados em `513f1e7`:** `klipper-web` é SPA (`ssr: false`) com 15 páginas, 41 componentes e 26 composables; não usa `useFetch` nem `useAsyncData`. Depende do Nuxt para rotas, `navigateTo`, `useState`, `useCookie`, fontes, PWA e testes (45 dos 70 arquivos de teste usam `mountSuspended`). O Nitro ainda faz duas coisas em produção: o proxy `/api/**`, que mantém o cookie de refresh na mesma origem, e o nonce do CSP. `quebec-web` tem `ssr: true` e é avaliado à parte.

| Frontend | A favor | Contra / a medir |
|---|---|---|
| Manter o Nuxt, na versão 4 | Menor mudança de código e testes; preserva rotas, PWA e CSP. | Cada versão tem suporte só até seis meses após a seguinte; ferramental de servidor para uma SPA. Permanecer na versão 3 não é opção de longo prazo: sem suporte desde 31/07/2026. |
| Vue 3 com Vite | Menos dependências e build estático; componentes Vue reaproveitáveis. | Reescrever rotas, estado, cookies, fontes, PWA e boa parte dos testes; substituir proxy e nonce fora do Nitro. |

| Infraestrutura | A favor | Contra / a medir |
|---|---|---|
| Manter Vercel, Render e Neon | Em operação; nenhum trabalho. | Três provedores e proxy entre origens; latência e reinício do plano gratuito a medir. |
| Consolidar (ex.: Rails servindo o build estático) | Mesma origem sem proxy; menos provedores e segredos. | Perde CDN e previews da Vercel; acopla os deploys; exige novo CSP. |
| Vertra Cloud, Shard Cloud e Hyze Cloud | A investigar: indicadas por Roberto em 23/12. | Nada verificado ainda e nenhuma mudança aprovada. |

**API que dorme:** no plano gratuito do Render, a API para depois de um tempo sem uso, e a primeira resposta demora. O #314 tira essa espera da tela de entrada, mas não do primeiro login nem do cadastro. A decisão de infraestrutura precisa medir essa demora e dizer se ela é aceitável, com custo.

**Investigar em cada uma das três nuvens,** em fonte oficial: Rails 8 e PostgreSQL 18; backup e restauração; região, privacidade e LGPD; HTTPS, domínio próprio e cookie na mesma origem; logs e retenção; deploy e reversão; histórico de disponibilidade; custo total; saída sem dependência do provedor. Sem conta, contratação nem dados do Klipper antes de autorização.

**Método:** matriz de subsistemas, indicadores e regras de [migração de arquitetura](CLAUDE-process.md#migração-de-arquitetura). Inventariar roteamento, estado, autenticação, cookies, CSP, proxy, fontes, PWA, testes, build e deploy. Pesam também o prazo de suporte, a reversibilidade e a compatibilidade com Capacitor.

**Backend:** Rails e PostgreSQL permanecem. Reescrita em Rust ou outra linguagem só com necessidade concreta demonstrada.

**Referência:** [FrankMega, de Rails a Rust](https://akitaonrails.com/2026/12/20/frank-mega-de-ruby-on-rails-a-rust-topcoat-licoes-aprendidas/), de Fabio Akita. Lição aproveitada: pedir paridade total levou o agente a recriar à mão o que o destino já oferecia. O autor avisa que o projeto é pequeno; os números dele não se aplicam ao Klipper.

**Capacitor (só avaliar):** o app empacotado precisa de build estático e roda em origem própria, sem o proxy. Rever então o cookie de refresh `SameSite=Lax`, o CORS, o CSP por nonce e o service worker. Nenhuma decisão deve impedir esse caminho.

**Achados catalogados para a revisão:**

- **Supabase Preview:** integração legada; a produção usa o Neon. O check falhou em `513f1e7` por conexão recusada e em `609beee` por tempo esgotado; não é job da CI. Evidências no [histórico](docs/history/WORKFLOW.md#supabase-preview). Desvincular é ação de Roberto no painel do Supabase, sem excluir o projeto (ver etapa 2).
- **Versão do PostgreSQL:** produção no 18, CI e ambientes locais no 16. Avaliar alinhamento.
- **Agentes de auditoria:** os prompts em `.github/claude-prompts/agents/` ainda citam o `backup-db.yml` removido.

### Etapas 3, 5 e 6 — achados confirmados

- **Etapa 3:** FIN-010 a 013, ARCH-013, ARCH-018, crédito na fatura Itaú, membro por portador na importação e projeção da dívida contra K-10/K-11. O sinal de débito do BTG (FIN-005) depende de extrato real, na etapa 9.
- **Etapa 5:** remover o código sem uso (ARCH-030 e correlatos), com aprovação.
- **Etapa 6:** ARCH-004, 005, 008, 009, 011, 014 e 034, com UX-12.

### Etapa 9 — homologação integral

Desktop, mobile real, teclado, acessibilidade, lançamento/contas/painel/exportação, além dos itens de "Homologação" nas tabelas abaixo. O isolamento é comprovado na etapa 2 e repetido aqui na jornada completa. A restauração em banco isolado precisa estar comprovada antes da operação definitiva.

**Homologação pendente do `pdf-reader` 2.18.0:** o #278 (2.17.0) e a atualização para a 2.18.0 foram validados só com PDFs sintéticos. Quando houver acesso aos extratos reais, rodar as specs com PDF real (12 puladas na CI) e reimportar um extrato já importado de cada banco, inclusive Santander, que não tem spec com PDF real; esperado: nenhum lançamento novo. Pode ser antecipada quando os arquivos estiverem acessíveis. Até lá, evitar reimportar extratos antigos.

**Ambiente dessa homologação:** local, privado e isolado, com banco descartável. PDFs, descrições, valores e dados pessoais não entram em logs, relatórios, commits nem CI; o resultado registra só contagens e aprovado ou reprovado. As fixtures reais seguem fora do Git, conforme as [instruções](apps/klipper-api/spec/fixtures/pdf/README.md).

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
| UX-12 | Duplicação real de componentes/estados (etapa 6). |
| UX-16 | Acessibilidade dos gráficos e alternativa tabular (etapa 6). |
| PERF-06 | Parcial: agregação SQL existente; medir consultas por conta (etapa 4). |
| PERF-10 | Medir assets/PWA (etapa 4). |
| PERF-11 | Medir custo de auditoria nos relatórios em Postgres (etapa 4). |
| PERF-12 | EXPLAIN e volume realista antes de criar índices (etapa 4; índice só na 7). |
| PERF-14 | Baseline de produção, sem dados financeiros identificáveis (etapa 4). |

**Segurança das dependências:** a CI de `main` ficou vermelha por avisos novos em `pdf-reader` (2.16.0) e `domutils` (3.2.2). Corrigida no [#278](https://github.com/Borussia80/Klipper/pull/278), com CI da `main` e deployments confirmados. O `overrides` de `domutils` nos dois frontends é temporário: remover quando a árvore do Nuxt resolver `domutils` 4.1.0 ou superior sem ele, com auditoria e build verdes.

**Initializer do `pdf-reader` temporário** (`apps/klipper-api/config/initializers/pdf_reader.rb`): remover quando a homologação com PDFs reais mostrar as mesmas descrições sem ele, ou quando a identidade dos lançamentos já importados e o reconhecimento dos layouts deixarem de depender dos espaços. Reavaliar a cada atualização da gem, porque ele usa métodos internos. Na 2.18.0, que corrige a CVE-2026-159134 e encerra a exceção na auditoria, passou a manter também a regra anterior de espaçamento entre palavras.

A atualização de dependências [#260](https://github.com/Borussia80/Klipper/pull/260) substituiu #209 (`ipx` 4.1.0); não é um dos 30 itens. Evidência informada para #271: 602 testes Vitest, RSpec e CI obrigatória verdes; deploy frontend Vercel e backend Render. A CI de aplicação não valida automaticamente a geração dos relatórios de auditoria.

### Privacidade da busca — acompanhamento após #273

O termo passou ao cabeçalho `X-Search`, com validação e filtro de logs Rails; a URL não carrega mais o termo. O PR registrou 606 testes Vitest, validação do proxy em build de produção com API simulada e CI verde; os deployments foram informados como concluídos. Permanecem riscos residuais: logs internos de Vercel, Render e Cloudflare podem registrar o cabeçalho; logs SQL do PostgreSQL podem conter o termo escapado; URLs antigas do #271 podem persistir até expirar a retenção. A publicação separada do frontend/backend admite janela transitória de filtro ignorado pela API.

**Aceite operacional pendente:** executar busca autenticada em produção com marcador fictício único (sem dados pessoais), conferir logs acessíveis e políticas de retenção, registrar superfícies não verificáveis. Não declarar ausência de exposição sem evidência; se houver vazamento comprovado, priorizar correção mínima. Não recontar UX-09.

## Domínio, operação e produto

Verificar o que já existe é da etapa 3; ampliar é da etapa 10. Status anteriores são hipóteses a reconciliar, não uma declaração de conformidade. As dependências aprovadas permanecem no [plano de domínio](docs/domain-research/05-plano-implementacao.md) e nas [specs](docs/domain-research/03-specs/). D1 precede D0; módulo P somente após D1–D8 e os cenários P0. O plano de UX preserva os [critérios das jornadas](docs/ux-research/06-plano-implementacao.md), subordinados ao domínio.

| Frente | Situação / evidência necessária |
|---|---|
| D0–D3 | Núcleo financeiro integrado parcialmente (#181); verificar saldo, correção, transferência e estorno. C-4: validar recusa de lançamento manual anterior à abertura e aviso de importação (saldo/histórico corrigidos no #203). |
| D4 | Cartão, fatura, vencimento, parcelas; verificar critérios e dependências de painel. |
| D5 | Importação e conciliação: CSV/PDF existentes; validar idempotência, mapeamento e desfazer; relacionar UX-10. **Conta de destino corrigida:** em CSV e PDF, trocar a conta durante a análise gravava os lançamentos na conta trocada, sem aviso (comprovado em `0f45095`). O seletor agora fica bloqueado durante a análise, a confirmação mostra a conta e mudar o destino exige nova análise. Resta decidir se a API também deve recusar confirmação em conta diferente da analisada. |
| D2/D5 | **Três operações distintas sobre saldo.** *Correção do saldo inicial* (existe, #285): conserta o cadastro e muda todo o histórico derivado. *Ajuste de saldo* (C-8; `kind: adjustment` já existe no modelo, sem tela): um lançamento visível na data, sem mexer no passado. *Conciliação bancária* (C-7 a C-10b, não implementada): compara com o banco, cria o ajuste e marca os lançamentos conferidos. Avaliar em D5 o reaproveitamento do que já existe; nada a criar agora. |
| Limites do #285 | Cartões têm saldo inicial, mas não passam por "Editar conta": um cartão cadastrado com valor errado não se corrige pela tela. Registros mensais de patrimônio já salvos não são recalculados, e o gráfico pode mostrar um degrau após a correção. Recálculo retroativo não autorizado. |
| D6–D8 | Recorrência, regras de categorização e orçamento/ritmo; verificar implementação. |
| Módulo P | Patrimônio, preço, desempenho e projeção; após D1–D8. |
| Kakebo | [Spec](docs/KAKEBO.md); persistência do ciclo mensal a verificar. |
| Domínios financeiros | [ADR 007](docs/adrs/proposed/ADR-2026-11-19-007.md), proposta; orçamento em modo limite. |
| C-17 | [Recursos livres](docs/domain-research/03-specs/02-contas-saldos-patrimonio.md), depende de D2/D4. |
| Provisionamento | [Spec 21](docs/domain-research/03-specs/21-provisionamento-voluntario.md), depende de C-17/D4. |
| Receita futura | [Spec 22](docs/domain-research/03-specs/22-comprometimento-da-receita-futura.md), depende de D4 e specs 05/19/21. |
| Operação segura | [Alfa](docs/alpha/01-operacao-segura.md) e [acesso mobile](docs/alpha/03-acesso-mobile.md): não declarar liberação sem validação no aparelho e restauração comprovada. A falha de configuração de backup de novembro é evidência histórica; o estado atual está na etapa 2. |

## Reconciliação de demandas herdadas

As seguintes verificações migram para as frentes acima, sem duplicar IDs nem presumir que achados antigos ainda existem. Não iniciar uma frente adicional só por constar nesta tabela.

| IDs de origem | Destino e critério de revalidação |
|---|---|
| UX-R1/R4 | Etapa 6 (UX-12): verificar duplicação e estados carregando/vazio/erro/sessão/offline; nenhuma ausência de dado apresentada como zero. |
| UX-R2/R6 | Homologação (etapa 9): contraste sobre fundo real, débito/crédito sem depender de cor, labels, erro anunciado e retorno de foco de modal; apresentar evidência e corrigir apenas falhas reproduzíveis. |
| UX-R3 | Integrado historicamente: rótulos Entradas/Saídas; conferir regressão na jornada. |
| UX-R5 | Homologação: tarefa completa em 320/375/414 px e aparelho real (criar, editar, excluir em lote, importar/confirmar PDF, navegar relatórios), inclusive teclado virtual. |
| UX-R7 | Homologação: confirmar invalidação após mutação e consistência entre telas do mesmo recurso; sem abstração nova sem falha. |
| UR-1/2/5 | Entregas históricas #109/#111/#113: conferir mês vazio com histórico, exigência de conta de importação e ações rápidas na jornada; UR-2 também integra aceite de UX-10. |
| UR-3 | D5/D7: medir acerto de categorização com amostra sintética representativa, definir meta antes de mudar regras locais; não adotar ML por hipótese. |
| UR-4/6 | Homologação do cadastro: confirmação e próximo passo real, sessão e progresso baseados nos dados; #267 corrigiu promessas do onboarding. Revalidar rotas antes de propor remoções. |
| UR-7 | D4: manter cartão como conta e conferir ciclo de fatura, limite e vencimento, conforme regras de domínio vigentes. |
| Lacunas 1/1.5, 2/3/5 | Implementações históricas: validar PDF/dedupe em D5; portador, natureza e ranking de dívida na evolução de domínio, sem recriar o existente. |
| Lacunas 6/7 | Módulo P: runway/projeção e avaliação de carteira dependem de dados confiáveis; verificar specs 12/18. |
| Bugs históricos | Investimentos: valor calculado e variação não inventada; orçamento: diferenciar sem limite de 0%; configurações: tokens definidos. Revalidar nas etapas 6 e 9, conforme escopo. Alerta de reembolso: não ampliar o fluxo recusado; se ainda exibido, distinguir janela e mês. |
| Lacuna 4 | Não reabrir fluxo operacional de reembolsos; preservar regras existentes e decisão de produto. |
| OBS-1, FIN-1–3, UX-1–5, SEC-01–25; C1–C3, A1–A6, M1–M6, B1–B3 | Reconciliados em 23/12; pendências e destinos no [histórico](docs/history/WORKFLOW.md#reconciliação-por-causa-raiz-23122026). |

**Fora do escopo atual:** fluxo operacional de reembolsos de saúde (Gestor-Reembolsos), tema claro, envelope completo. Preservar as decisões de produto até nova autorização.

## Governança

- Decisões explícitas do usuário, ADRs aceitos e specs normativas prevalecem sobre propostas históricas. Este arquivo determina a prioridade operacional; não altera regras financeiras, licenças ou clean-room.
- Toda entrada nova precisa de ID/origem, problema demonstrável, critério de aceite e evidência de fechamento (PR, teste, medição ou justificativa de não intervenção).
- Relatórios automáticos são evidência, não ordem de execução. Não editar manualmente arquivos gerados, salvo para [encerrar um achado com evidência](docs/history/WORKFLOW.md#registro-automatizado-da-auditoria). Catalogar novos IDs, revalidar os antigos e relacionar achados coincidentes a uma única demanda.
- Após cada entrega e antes da próxima demanda, o agente responsável pela triagem compara os PRs de relatório com o commit de origem e o registro integrado. Preserva achados únicos (ID, commit, evidência, status e link) e propõe integrar o relatório mais recente e completo que não sobrescreva histórico. Com aprovação do mantenedor, encerra os substituídos/duplicados com comentário que referencia o relatório preservado; não fecha um PR com evidência exclusiva ainda não catalogada, nem força merge de relatório antigo. Relatórios incompletos ficam identificados como tal. A contagem de PRs não mede dívida funcional.
- O scan estático de 21/12 está vinculado ao [#264](https://github.com/Borussia80/Klipper/pull/264); catalogado, não integrado. Integrar o artefato em sua demanda própria após revisão, sem tratar zero achados reportáveis como garantia de segurança.
- Ao encerrar uma frente, atualizar este roadmap e preservar seus vínculos no [histórico do workflow](docs/history/WORKFLOW.md). Não criar um segundo roadmap.
