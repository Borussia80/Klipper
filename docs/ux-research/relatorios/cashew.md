# Cashew — relatório ação → reação

> **Arquivo histórico — não usar como fila de execução ou status vigente.** Consulte o [roadmap único](../../../ROADMAP.md) e o [catálogo do workflow](../../history/WORKFLOW.md). Evidências, limitações e decisões originais foram preservadas.


- Licença / classe (12): GPL-3.0 · UX observável / caixa-preta
- Versão ou commit: PWA oficial em execução; versão não exposta na sessão
- Ambiente: `https://budget-track.web.app/`, armazenamento local de laboratório, sem login nem sincronização
- Data: 2026-10-20
- Tarefas executadas / bloqueadas: C1–C4 executadas parcialmente; edição de uma transferência e orçamento C5 permanecem pendentes

| # | Estado inicial | Ação | Reação na tela | Reação nos dados (saldo, lista, orçamento) | Fonte | Regra extraída | Teste de aceite no Klipper |
|---|---|---|---|---|---|---|---|
| C1.1 | Lista com uma conta prévia de laboratório | Criar `Laboratório A` e `Laboratório B` pelo fluxo de conta | A criação concluiu ao definir o nome. O controle de valor inicial começava em R$ 0, mas o fluxo observado não criou um lançamento de abertura datado. | As duas contas novas apareceram com zero transações e R$ 0. | execução · PWA oficial | Uma conta sem saldo de abertura deve continuar legível como zero e sem histórico; saldo inicial diferente de zero precisa ter origem e data auditáveis, não apenas alterar o cabeçalho. | UXR-02: criar conta com saldo inicial gera um evento de abertura, com data, origem e saldo acumulado no histórico. |
| C1.2 | `Laboratório A` com R$ 0 | Adicionar receita sintética de R$ 100 na categoria Renda | A conta selecionada e a categoria ficaram visíveis antes da confirmação; o produto retornou à lista depois de salvar. | A conta passou a mostrar uma receita e saldo R$ 100. | execução · PWA oficial | Receita posterior e saldo de abertura não podem ser apresentados como o mesmo tipo de evento. | UXR-02: histórico diferencia abertura de conta de movimento ordinário, mesmo quando ambos alteram saldo. |
| C3.1 | A com R$ 100; B com R$ 0 | Transferir R$ 40 de A para B | A tela mostrou origem, destino e o saldo projetado nas duas pontas antes de confirmar; após salvar, exibiu confirmação breve com A → B. | A passou a R$ 60 (2 transações) e B a R$ 40 (1 transação); o total das duas permaneceu R$ 100. | execução · PWA oficial | Transferência deve expor explicitamente as duas contas e o saldo resultante antes de gravar. | UXR-03: pré-confirmação lista origem, destino, valor e saldos projetados; gravar atualiza ambas as pontas no mesmo resultado. |
| C3.2 | Transferência C3.1 aberta pela ponta de destino | Pedir exclusão | Primeiro houve confirmação da transação; em seguida, o produto explicou que a transferência é composta por duas transações e ofereceu `Apenas atual` ou `Exclua ambos`, exibindo as duas linhas. | Ao escolher excluir ambas, B voltou a R$ 0 e A a R$ 100. O aviso posterior apenas informou a exclusão; não mostrou desfazer. | execução · PWA oficial | Exclusão de transferência não pode esconder a decisão entre remover uma ponta e remover o vínculo inteiro. A possibilidade de uma ponta isolada é risco que o Klipper deve tratar explicitamente. | UXR-03/04: confirmação explica o efeito em cada ponta; exclusão atômica é a ação padrão e desfazer temporal restaura ambas. |
| C2.1 | `Laboratório A` com três despesas de teste de R$ 5 | Excluir `C4 rápido 3` no detalhe | A confirmação nomeou o movimento; após confirmar, a lista removeu a linha e apareceu um aviso de exclusão sem ação de desfazer visível. | Saldo passou de R$ 85 para R$ 90 e o total da lista de quatro para três movimentos. | execução · PWA oficial | Confirmação evita exclusão acidental, mas não substitui recuperação curta e observável. | UXR-04: após excluir, oferecer `Desfazer` com duração e recompor lista, conta, orçamento e alertas juntos. |
| C4.1 📱 | Largura de 390 px; A com conta e categoria recentes | Registrar três despesas de R$ 5 em Mercado, cada uma com título próprio | A navegação condensou-se em quatro destinos — Início, Transações, Orçamentos e Mais — com `+` flutuante. Cada repetição abriu título, categoria, quantia/conta e CTA de salvar, sem rolagem lateral. | As três inclusões reduziram A de R$ 100 para R$ 85; após excluir uma no C2.1, ficou R$ 90. | execução · PWA oficial · 390 px | A sequência observada exigiu seis toques de controle do `+` até salvar (mais a digitação do título): `+`, abrir categoria, escolher categoria, escolher conta, quantia, salvar. Repetições tiveram o mesmo caminho. | UXR-07: o Klipper deve atingir no máximo quatro toques após `+` quando conta e categoria recentes já estão conhecidas; título opcional não deve bloquear valor/categoria. |

## Testes de aceite novos ou alterados por UXR

- UXR-02: conta criada com saldo de abertura diferente de zero tem evento datado no histórico; uma receita posterior não pode ser confundida com esse evento.
- UXR-03: criar e excluir transferência confirma as duas pontas, preserva o total e restaura ambas no desfazer; o produto não permite deixar contrapartida órfã por acidente.
- UXR-04: exclusão de movimento e de transferência fornece desfazer temporário e restaura os agregados financeiros afetados.
- UXR-07: em 390 px, conta e categoria recentes permitem lançar despesa em até quatro toques depois de `+`, sem título obrigatório.


## Lote 1 — 2026-10-31

- Instrumentação: Playwright MCP e navegador manual indisponíveis; axe não executado.
- Ambiente previsto: PWA oficial, somente com dados sintéticos locais, sem login ou sincronização. Não foi possível abri-la nesta sessão.
- Nenhum dado de laboratório foi criado; não há capturas nem saldos observados nesta sessão. Nenhum código, CSS, template ou configuração do Cashew foi lido.

| # | Estado inicial | Ação | Reação na tela | Reação nos dados (saldo, lista, orçamento) | Fonte | Regra extraída | Teste de aceite no Klipper |
|---|---|---|---|---|---|---|---|
| C3.3 | Não obtido | Criar transferência sintética | bloqueado: navegador indisponível; PWA não observável nesta sessão | Saldos e lista não observados | — | — | — |
| C3.4.1 | Não obtido | Editar destino em 1440 px | bloqueado: navegador indisponível; PWA não observável nesta sessão | Saldos e lista não observados | — | — | — |
| C3.4.2 | Não obtido | Editar destino em 390 px | bloqueado: navegador indisponível; PWA não observável nesta sessão | Saldos e lista não observados | — | — | — |
| C3.5 | Não obtido | Excluir uma ponta se houver escolha | bloqueado: navegador indisponível; PWA não observável nesta sessão | Saldos e lista não observados | — | — | — |
| C3.6 | Não obtido | Procurar restauração | bloqueado: navegador indisponível; PWA não observável nesta sessão | Saldos e lista não observados | — | — | — |

### Testes de aceite novos ou alterados por UXR — lote 1

Nenhum: não houve observação nova. As células da matriz permanecem inalteradas.

## Lote mobile M3/M4 — 2026-11-19

- Ambiente previsto: PWA oficial `https://budget-track.web.app/`, sem login, com armazenamento local e dados sintéticos.
- Largura: 390 px.
- Bloqueio desta sessão: a automação de navegador retornou `The browser access host is unavailable`; a PWA não foi aberta.
- Nenhum dado foi criado, editado ou excluído. Sem prints, saldos, duração, contagem nova de toques, erros de interação ou foco observados. Nenhum código/CSS/configuração foi consultado.
- A observação C4.1 existente (três despesas, seis toques cada) não foi repetida. Ela permanece somente como evidência de 2026-10-20; este lote não acrescenta medida de lançamento rápido.

| # | Estado inicial | Ação | Reação na tela | Reação nos dados (saldo, lista, orçamento) | Fonte | Regra extraída | Teste de aceite no Klipper |
|---|---|---|---|---|---|---|---|
| M3.1 / C3.4.2 | bloqueado: PWA não abriu | Editar a transferência sintética em 390 px | bloqueado: navegador indisponível | dois saldos e vínculo não observados | execução bloqueada | — | — |
| M3.2 / C3.5 | bloqueado: PWA não abriu | Excluir a transferência e conferir as duas pontas | bloqueado: navegador indisponível | dois saldos, lista e vínculo não observados | execução bloqueada | — | — |
| M4.1 | bloqueado: PWA não abriu | Observar gesto de arrastar dentro da tela e alternativa por botão | bloqueado: navegador indisponível | não observado | execução bloqueada | — | — |
| M4.2 | bloqueado: PWA não abriu | Observar toque longo, descarte/undo e foco após fechar o fluxo | bloqueado: navegador indisponível | nenhum rascunho ou movimento criado | execução bloqueada | — | — |

### Fechamento M3/M4

UXR afetados: UXR-03, UXR-04, UXR-07 e UXR-08. Não há reação nova para inserir na matriz 11. M3.1 e M3.2 retomam lacunas previamente bloqueadas; M4 não replica a medição já registrada em C4.1.
