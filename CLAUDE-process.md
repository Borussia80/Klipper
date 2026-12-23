# CLAUDE-process.md — Klipper · Processo de Desenvolvimento
> Carregue este arquivo antes de qualquer mudança no repositório.

---

## PONYTAIL FULL — ANTES DE ESCREVER CÓDIGO

Pare na primeira alternativa suficiente:

1. A mudança é mesmo necessária?
2. O projeto já tem isso?
3. A biblioteca padrão resolve?
4. O framework ou a plataforma resolve?
5. Uma dependência já instalada resolve?
6. Poucas linhas resolvem?
7. Só então, código novo.

**Regras:**
- Corrigir a causa raiz com o menor número de arquivos; preferir remover a acrescentar.
- Sem evidência, não criar abstração, dependência, cache, índice, fila, endpoint ou migração.
- Sem refatoração preventiva ou estética. Performance só com medição antes e depois.
- Demanda já atendida se encerra com evidência, sem código.

**Inegociáveis:** integridade dos cálculos financeiros, segurança e privacidade, isolamento entre usuários, validação de entradas, consistência e persistência, acessibilidade, cobertura de testes e requisitos aprovados. Simplificar nunca justifica reduzir um deles.

**Todo PR informa:** linhas de produção e de testes (+/−), saldo líquido, arquivos modificados, dependências adicionadas, alternativas descartadas, evidências de funcionamento e riscos residuais.

**Validação:** só dados fictícios em testes, logs e relatórios. Não declarar risco eliminado sem evidência. Merge só com CI verde e aprovação de Roberto; depois dele, conferir a CI da `main` e os deployments.

---

## TDD — CICLO OBRIGATÓRIO

```
① Red    — escreva o teste que descreve o comportamento. Ele DEVE falhar.
② Green  — escreva o mínimo de código para o teste passar. Exatamente o mínimo.
③ Refactor — melhore o design. Nenhum teste pode quebrar.
```

**Regras sem exceção:**
- Código sem teste correspondente não é aceito em nenhuma função pública.
- O teste é escrito **antes** do código. Sempre.
- Um teste escrito após o código é auditoria post-mortem — não é TDD e não conta.
- Se há um bug: primeiro escreva o teste que o reproduz. Só então corrija.
- Features sem teste de aceitação não são iniciadas.
- Mudança só de documentação ou de lockfile não exige teste novo; se alterar comportamento, exige.

---

## F.I.R.S.T. — TODO TESTE SATISFAZ AS CINCO PROPRIEDADES

| Letra | Atributo | Regra concreta neste repo |
|---|---|---|
| **F** | Fast | RSpec/Vitest devem ser rápidos. I/O de rede e serviços externos sempre mockados. |
| **I** | Independent | Nenhum teste depende de estado de outro. RSpec isola o banco e Vitest reseta mocks/estado a cada teste. |
| **R** | Repeatable | Mesmo resultado em qualquer máquina, sem internet. Datas são fixadas e APIs externas são mockadas. |
| **S** | Self-Validating | Passa ou falha — sem inspeção de stdout ou log. `assert` com mensagem clara obrigatório. `print()` dentro de teste é proibido. |
| **T** | Timely | Teste escrito **antes** do código de produção. Esta é a propriedade mais violada e a mais importante. |

---

## SRP — SINGLE RESPONSIBILITY PRINCIPLE

Cada módulo, classe e função tem **exatamente um motivo para mudar**.

**Heurísticas de detecção de violação:**
- Nome contém "e" ou "ou" → `processa_e_salva`, `valida_ou_formata` → responsabilidade dupla.
- Função mistura assuntos ou níveis de abstração, ou é difícil de ler e testar → avalie separar por responsabilidade.
- Quantidade de linhas não decide: função longa, coesa e legível fica inteira. Não fragmentar em partes que só fazem sentido juntas.
- Adicionar feature exige modificar classe que "não deveria precisar mudar" → responsabilidade errada.

---

## PRÁTICAS XP

### Pair Programming
Toda sessão com Claude Code é pair programming assistido. Roberto define **o quê** e **por quê**. O agente executa, questiona e propõe. Roberto revisa cada diff antes de aceitar. O agente não faz commit sem aprovação explícita.

### Integração Contínua
GitHub Actions em todo push:
```
Brakeman/Bundler Audit → RuboCop → RSpec → ESLint → vue-tsc → Vitest
```
Nenhum merge com CI vermelho. "Vou corrigir depois do merge" não existe.

### Refactoring Contínuo
Não é sprint separado. Acontece no passo **Refactor** de cada ciclo TDD.

**Sinais de refactoring, só no código que a demanda já altera:**
- Duplicação de lógica (DRY)
- Função sem coesão ou difícil de ler (não pelo número de linhas)
- Classe com mais de uma responsabilidade (SRP)
- Teste que depende de outro teste (F.I.R.S.T.-I)
- Nome que precisa de comentário para ser entendido

### Feedback Curto

| Camada | Meta |
|---|---|
| Suite local (RSpec/Vitest) | < 10 s |
| CI completo (Actions) | < 3 min |
| Review de PR | mesmo dia útil |
| Deploy em produção | automático após merge em `main` |

---

## TEMPLATE DE NOVO MÓDULO

Backend: `apps/klipper-api/app/services/minha_regra.rb` + `apps/klipper-api/spec/services/minha_regra_spec.rb`.
Frontend: `apps/klipper-web/composables/useMinhaRegra.ts` + `apps/klipper-web/composables/__tests__/useMinhaRegra.test.ts`.
Em ambos os casos, o teste de comportamento deve existir e falhar antes da implementação.
