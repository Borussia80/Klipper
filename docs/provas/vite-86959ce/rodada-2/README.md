# Rodada 2 — correções do PWA após contraparecer

**Base imutável:** main `86959ce676a8ad9dddef6f1010a9451131db072b` · Primeira prova: `20b96ba43510ca95219152ebb0344cc3b7039fce`. ADR 010 continua **proposed**. Somente evidência em branch, nenhum PR ou deploy.

## Correção mínima

Reconhecemos a falha do primeiro teste: ele permitia uma recarga feita pelo próprio teste após timeout, e a segunda versão mudava apenas o HTML, sem remover o arquivo de uma rota lazy. Isso não comprovava atualização do produto.

- **PWA:** o script de registro gerado por VitePWA registrava o SW, mas não implementava a recarga dos clientes na ativação da atualização. Usamos o módulo virtual `virtual:pwa-register` já instalado e o modo `autoUpdate` existente. A nova versão é aplicada pelo ciclo de vida do plugin.
- **Navegação antiga:** quando a publicação remove um chunk, o evento nativo do Vite identifica a falha de preload; o router recupera a rota de destino, em vez de deixar o usuário na tela anterior. Só para o erro de preload observado no router, online, mesma origem, com guarda em sessionStorage; uma tentativa para o destino até navegação bem-sucedida. Se faltar storage ou o erro persistir, não induz loop. Não intercepta falhas arbitrárias de API, não adiciona polling, não reexecuta mutações.
- **Escopo:** patch suplementar em 3 arquivos (+28/-1), nenhuma dependência/lock alterado. Não troca a política existente de autoUpdate, não redesenha aplicação nem implementa sincronização offline.

## Prova

Antes da correção, a nova rodada executou 11 cenários: 9 passaram, os dois de atualização automática e recuperação da rota antiga falharam por timeout. Depois da correção, a prova acrescentou o caso de erro persistente e passou **12/12 duas vezes**. O log histórico red usa os 11 cenários então existentes; a versão final contém 12, sem chamada de recarga manual.

| Verificação | Resultado final |
|---|---|
| Nuxt 3, Node 22 | 630/630, duas execuções |
| Vite, Node 22 | 618/618, duas execuções completas após a correção; instalação limpa com mesmo lock nesta rodada |
| Reconciliação | 630 destinos; TSV idêntico byte a byte; 12 de infra Nitro/h3 pendentes |
| Sensibilidade | mutação refresh não compartilhado: 2 falhas; fórmula financeira invertida: 3; restauração: 618/618 |
| CSP, sessão, PWA, rota e falha persistente | 12/12 em duas execuções, Chromium 158.0.8127.0 |
| Responsividade | 39/39 |
| Lint, TS, build A e B | aprovados; avisos de instalação já registrados |
| Fontes | 17 WOFF2 previamente gerados pela própria baseline, hashes conferidos; teste de renderização no Chromium passou |
| Tamanho | lock inalterado (563 entradas); soma gzip JS 231462 → 234193 bytes (+2731); arquivos públicos 1467963 → 1474678 bytes |

O script agora faz dois builds distintos. O B contém marcador no HTML e um atributo de teste na rota Orçamento, alterando seu hash; o servidor local deixa de servir os chunks A. O teste observa 404 real para o antigo chunk e comprova chegada ao Orçamento do build B. Outro teste abre duas abas A controladas pelo SW, troca a publicação e solicita **somente a verificação de atualização do SW** (reg.update), não reload; ambas precisam receber B por conta própria. Isso demonstra reação à atualização, não mede quando o navegador detecta espontaneamente uma nova publicação. Um terceiro teste impede também a carga do chunk B, confirma uma única navegação de recuperação e ausência de loop; o erro provocado continua reportável, sem promessa de tela funcional quando os arquivos são realmente indisponíveis.

Todas as asserções unitárias portadas da rodada 1 estão intocadas. Não reproduzimos as nove mutações adicionais do Claude, pois o arquivo novo completo não acompanhou a mensagem; repetimos as duas mutações originais. O arquivo anexado era a versão 2 do parecer **anterior** à revisão da prova. O novo relato textual forneceu os achados e a decisão.

## Reproduzir e decidir

Na pasta superior, execute `bash reproduzir.sh` (aplica vite.patch, depois rodada-2/pwa.patch). Para sensibilidade, execute `bash mutacoes.sh /tmp/.../vite` no diretório temporário informado pelo roteiro. A aplicação conjunta dos patches foi conferida byte a byte com a prova testada. Nesta rodada, todas as etapas foram executadas separadamente nas cópias isoladas; o roteiro integral atualizado fica para execução independente. Sem rede de fontes, conservar a verificação dos hashes ou declarar a limitação.

Os 12 testes específicos de Nuxt seguem registrados, sem aprovação fictícia. Conforme o parecer do Claude: dois contratos de cabeçalhos/cookies bloqueiam a Porta 2, quatro exigem substituição e seis podem ser encerrados com justificativa na Porta 2. Não encerramos nenhuma pendência formal. A transição da instalação Nuxt de produção para Vite, Safari/iOS/Android físicos, Vercel/HTTPS e cache real com duas contas continuam por comprovar. A prova utiliza apenas localhost e fixtures fictícios.

**Solicitação de revisão:** confirmar os dois novos cenários sem reload manual, a proteção contra recarga repetida, os 630 destinos e o patch +28/-1; emitir parecer da Porta 1. Não alterar ADR, main, roadmap ou começar migração.
