# Prova experimental — Vue 3 + Vite (ADR 010, Porta 1)

> **Atualização — rodada 2:** a revisão independente encontrou duas regressões no PWA. Estão corrigidas na prova; leia [rodada-2/README.md](rodada-2/README.md). O roteiro reproduzir.sh agora aplica também o patch complementar e usa os testes reforçados. Os resultados abaixo documentam a rodada 1, preservada no histórico. A Porta 1 continua à espera do parecer independente.

**23/12/2026 | Base imutável:** `86959ce676a8ad9dddef6f1010a9451131db072b`, após #292. Prova isolada, sem decisão de arquitetura, sem PR, sem mudança da main. Dados de teste fictícios. Todos os 184 arquivos rastreados do frontend foram conferidos, por SHA-1 Git blob, contra a árvore da base (`base-tree.json`). Backend, dados, infraestrutura e deploy não foram alterados.

## Resultado e decisão solicitada

Arquitetura-alvo permanece Vue 3 + Vite; ADR permanece proposed. A prova fornece evidência para avaliação independente, não declara a Porta 1 aprovada. Não confundir pacote experimental com código pronto para produção.

| Verificação | Resultado observado |
|---|---|
| Nuxt 3 na base | 630/630, 0 falhas |
| Vite — Node 24.24.0 | 618/618, duas execuções completas |
| Vite — Node 22.24.0 / npm 11.21.3 | instalação limpa, 618/618, lint, vue-tsc e build sem falhas |
| Identidade dos testes | 630 chaves únicas, 618 correspondências exatas arquivo + fullName; 12 pendentes, todas de infra Nitro/h3 |
| Financeiro | nenhum teste financeiro excluído; incluídos os testes novos de saldo inicial do #285 |
| Sensibilidade | 2 falhas esperadas com refresh não compartilhado; 3 com sinal de saldo de orçamento invertido; fontes restauradas |
| Navegador | 9/9, Chromium 158.0.8127.0, API sintética local |
| Layout responsivo | 39 checagens em 320, 360, 390, 430, 768 e 1440 px; não é comparação pixel a pixel |
| CSP | script-src 'self', sem nonce estático ou unsafe-inline para scripts, via servidor local de prova |
| PWA | service worker controla página, atualiza build A→B, API não cacheada, fontes locais; não é teste de instalação nativa |
| Vercel/Render | não utilizados; nenhuma conta real, nenhum preview HTTPS |

## Testes e limites

`reconciliacao-630.tsv` registra **cada** teste, baseline, resultado no protótipo e destino, sem renomear chaves. Os 10 testes de configuração do roteamento Nitro e dois de proxyRequest/h3 não executam no Vite. Permanecem no patch como referência, explicitamente excluídos das ferramentas; **não contam como aprovados**. Os contratos relevantes devem ser revalidados no proxy real (Porta 2); a revisão da Porta 1 deve decidir se algum desses contratos é bloqueante agora. O servidor de teste comprova a mesma origem, HttpOnly, refresh e no-store em localhost, não as garantias da Vercel, da CDN ou do Rails HostAuthorization. Não adicionar dependências de Nuxt para fingir que esses testes passaram.

A migração experimental usa Vue Router, imports explícitos, montagem Vue Test Utils (não mountSuspended), mock de módulos e router real em memória. Os testes não podem chamar a rede inadvertidamente. A contagem igual de títulos não prova sozinha a preservação das asserções: o revisor deve ler os diffs e executar os testes de sensibilidade.

Falha encontrada na própria prova: recarregar página protegida com token vencido e refresh recusado montava a página antes do redirecionamento, causando dois refreshes. Corrigido no protótipo, aguardando redirecionamento antes de montar. Registro anterior e posterior em logs/gate1-browser-{reload,final}.log. A correção de useConnectionStatus sincroniza navigator.onLine ao montar.

O host sintético impõe CSP e Cache-Control; tais cabeçalhos **não** são configuração real de deploy. O patch remove Nitro/vercel.json para fins experimentais e não fornece configuração de produção. PWA testado em localhost com browser Chromium, não no iOS, Android físico ou instalação já existente em produção. Não comprovados: API Rails/Neon real, cookies Secure e domínio HTTPS, cabeçalhos e cache da CDN com duas contas isoladas, rollback de produção, pixel parity, comportamento de todos os navegadores e fluxos offline completos. Nenhuma preparação para distribuição em lojas nem alteração de sessão mobile.

## Métricas comparáveis da execução Node 24

Contagem do lockfile: chaves node_modules/ (inclui opcionais); flag de produção = ausência de dev no próprio lockfile, não é uma árvore podada nem uma estimativa de dependências distribuídas ao navegador. Tamanho em bytes de arquivos regulares, excluídos symlinks, incluindo cache de ferramentas em node_modules. Gzip é soma de todos os arquivos JS/CSS, não tamanho da primeira navegação. Nuxt 4.7.1 convencional mantém a estrutura e muda package/lock; não é uma variante com todos os testes corrigidos.

| Métrica | Nuxt 3 | Nuxt 4.7.1 | Vite 7.3.8 |
|---|---:|---:|---:|
| Dependências diretas (incl. dev) | 20 | 20 | 24 |
| Entradas do lockfile | 1341 | 1257 | 563 |
| Sem flag dev | 892 | 813 | 43 |
| node_modules (bytes) | 422696245 | 489120649 | 201170550 |
| Arquivos públicos do build (bytes) | 1617125 | 1591567 | 1467963 |
| JS gzip (bytes) | 263974 | 252880 | 231462 |
| CSS gzip (bytes) | 26380 | 26289 | 19194 |

Lockfile reduzido em ~58% frente ao Nuxt 3 e ~55% frente ao 4. A quantidade de dependências diretas sobe porque elementos anteriormente implícitos tornam-se explícitos. Não há benchmark de latência, custo, RAM de produção, tamanho IPA/APK ou tempo de manutenção. Há avisos de pacotes dev glob obsoletos na instalação limpa; uma avaliação de segurança do lockfile é necessária antes de integrar.

## Reprodução

Requisitos: Git, Bash, Python 3, npm 11, Node 22 ou 24, acesso ao registry e aos provedores de fontes usados pela baseline, Chromium suportado pelo Playwright (ou `CHROMIUM=/path/do/binario`), portas locais 4010 e 4104 livres. Não usar arquivos .env da produção nem conectar API real. A função de preparação do patch foi verificada com git apply --check e aplicada, comparando byte a byte com os arquivos testados. O roteiro abaixo reúne os comandos efetivamente usados por etapa; o roteiro integral ainda requer execução independente.

A partir deste diretório na branch:

```sh
bash reproduzir.sh
# Opcional: sensibilidade, informar diretório temporário exibido
bash mutacoes.sh /tmp/.../vite
```

O script exporta a árvore original para um diretório temporário, aplica o patch só ali, restaura o lockfile Vite de `package-lock.vite.json.gz`, instala, constrói e testa a base e o protótipo. Fontes WOFF2 **não** são republicadas: são copiadas do build da própria baseline e conferidas por SHA-256. O CSS font-face da prova está no patch. Se a fonte upstream mudar ou ficar indisponível, a reprodução deve parar para avaliação — não desativar o check. Os 17 arquivos gerados pela baseline atual eram idênticos byte a byte aos usados na prova.

Para repetir a comparação de Nuxt 4, no WORK criado pelo script:
```sh
mkdir "$WORK/nuxt4"
git archive 86959ce676a8ad9dddef6f1010a9451131db072b apps/klipper-web | tar -x --strip-components=2 -C "$WORK/nuxt4"
cp package.nuxt4.json "$WORK/nuxt4/package.json"
gzip -dc package-lock.nuxt4.json.gz > "$WORK/nuxt4/package-lock.json"
(cd "$WORK/nuxt4"; npm ci --no-audit --no-fund; npm run build)
(cd "$WORK"; python3 /caminho/da/prova/medir.py)
```

Os logs foram reduzidos aos resultados relevantes e caminhos da máquina substituídos por $WORK. A tabela individual deriva dos JSON Vitest completos; os JSON de logs são resumos, não relatórios integrais. Os scripts permitem regenerar os relatórios completos. `vite.patch` contém mudanças de prova, inclusive testes; não aplicar em main ou ambiente publicado. Nenhuma credencial nem base de clientes faz parte deste pacote.

## Revisão independente solicitada ao Claude

1. Reproduzir usando o commit exato e verificar os 630 destinos, sobretudo se os 618 testes conservam suas asserções e se a classificação dos 12 é aceita.
2. Executar sensibilidade, sessão (inclusive refresh recusado na recarga), CSP, SW, fontes, financeiro e lint/tipagem/build; registrar divergências e falhas.
3. Revisar o lock, configuração de produção ainda ausente e riscos de regressão; recomendar aprovar, condicionar ou rejeitar a Porta 1, sem iniciar migração ou mudar o ADR.
4. Somente depois de parecer, decisão do Roberto e ordem do roadmap: eventual mudança funcional; a Porta 2 permanece independente.
