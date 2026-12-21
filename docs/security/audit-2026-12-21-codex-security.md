# Security Review: 11.01-Klipper

## Scope

Varredura Standard estática do repositório no commit c157c374690e1e5f720ea15f88108ad2e963e8e7, com 611 arquivos no inventário. Foram revisados os limites principais da API Rails, frontend Nuxt/PWA, landing Quebec e configuração de credenciais/deploy.

- Scan mode: repository
- Target kind: git\_worktree
- Target ID: target\_sha256\_8143d9b4bda4e824c2f1ff7a91208e7da24662f565682be2a8bd7ede0b6c3756
- Revision: c157c374690e1e5f720ea15f88108ad2e963e8e7
- Snapshot digest: codex-security-snapshot/v1:sha256:29911198b73aaed6aeeb1dbc3723b9be7c570938e161b019217ebcb7a14ba020
- Included paths: .
- Excluded paths: none
- Artifacts reviewed: apps/klipper-api/config/routes.rb, apps/klipper-api/app/controllers/api/v1/base\_controller.rb, apps/klipper-api/app/controllers/api/v1/auth\_controller.rb, apps/klipper-api/app/controllers/api/v1/password\_resets\_controller.rb, apps/klipper-api/app/controllers/api/v1/users\_controller.rb, apps/klipper-api/app/controllers/api/v1/accounts\_controller.rb, apps/klipper-api/app/controllers/api/v1/transactions\_controller.rb, apps/klipper-api/app/controllers/api/v1/transfers\_controller.rb, apps/klipper-api/app/controllers/api/v1/investments\_controller.rb, apps/klipper-api/app/controllers/api/v1/budgets\_controller.rb, apps/klipper-api/app/controllers/api/v1/reports\_controller.rb, apps/klipper-api/app/controllers/api/v1/imports\_controller.rb, apps/klipper-api/app/services/bank\_import/file\_guard.rb, apps/klipper-api/app/services/bank\_import/row\_signer.rb, apps/klipper-api/app/services/bank\_import/transaction\_writer.rb, apps/klipper-api/config/initializers/rack\_attack.rb, apps/klipper-api/config/initializers/cors.rb, apps/klipper-api/config/environments/production.rb, apps/klipper-web/composables/useApi.ts, apps/klipper-web/server/middleware/csp.ts, apps/klipper-web/server/plugins/csp-nonce.ts, apps/klipper-web/config/apiRouting.ts, apps/quebec-web/components/ProductCard.vue, apps/quebec-web/components/ProductsSection.vue, apps/quebec-web/components/PrinciplesSection.vue, apps/klipper-api/.kamal/secrets, apps/klipper-api/config/credentials.yml.enc

Limitations and exclusions:
- Não foi feita validação da configuração implantada no Vercel/Render, valores de ambiente, estado do banco ou controles externos.
- Não houve execução do produto, testes automatizados, validação dinâmica nem revisor independente.
- A revisão focou nos fluxos de segurança principais e seus controles; não foi uma leitura linha a linha de cada um dos 611 arquivos.
- A checagem local de credenciais identificou somente referências de ambiente e arquivo credentials.yml.enc criptografado; validade/uso de valores externos não foi verificada.

### Scan Summary

| Field | Value |
| --- | --- |
| Scan outcome | completed |
| Reportable findings | 0 |
| Severity mix | none |
| Confidence mix | none |
| Validation mode | Revisão de código e configuração-fonte, sem teste de exploração nem acesso a serviços externos. |

Canonical artifacts: `scan-manifest.json` and `findings.json`. This report is a deterministic projection of those files.

## Threat Model

Klipper é um sistema financeiro pessoal composto por API Rails 8/PostgreSQL, SPA/PWA Nuxt 3 e site institucional Quebec. O browser chama a API diretamente em desenvolvimento ou por proxy Vercel; a API valida JWT de acesso curto e cookie HttpOnly de refresh. Recursos e relatórios financeiros são associados ao usuário; importações processam CSV/PDF. O site Quebec serve conteúdo institucional estático.

### Assets

- Dados financeiros pessoais: transações, contas, saldos, investimentos, orçamento, importações e exportação de usuário.
- Credenciais e identidade: senha bcrypt, JWT, refresh cookie HttpOnly, tokens temporários de reset e assinaturas de importação.
- Integridade de dados financeiros e isolamento entre usuários.

### Trust Boundaries

- Visitante -\> login, cadastro e redefinição de senha; Rack::Attack limita requisições públicas em apps/klipper-api/config/initializers/rack\_attack.rb:1-30.
- Browser autenticado -\> BaseController exige token\_type access e token\_version atual antes de ações protegidas em apps/klipper-api/app/controllers/api/v1/base\_controller.rb:4-24.
- IDs de recursos -\> consultas e associações escopadas por current\_user em controllers Rails (por exemplo apps/klipper-api/app/controllers/api/v1/transactions\_controller.rb:169-188 e apps/klipper-api/app/controllers/api/v1/investments\_controller.rb:52-68).
- Browser e arquivo de importação -\> limites FileGuard, parsing CSV/PDF, assinatura RowSigner e validações de propriedade em TransactionWriter (apps/klipper-api/app/controllers/api/v1/imports\_controller.rb:6-104; apps/klipper-api/app/services/bank\_import/file\_guard.rb:1-39; apps/klipper-api/app/services/bank\_import/row\_signer.rb:4-25; apps/klipper-api/app/services/bank\_import/transaction\_writer.rb:1-48).
- Browser -\> API via base/proxy configurado em apps/klipper-web/config/apiRouting.ts:1-49; CSP por resposta e nonce em apps/klipper-web/server/middleware/csp.ts:1-40 e apps/klipper-web/server/plugins/csp-nonce.ts:1-17.
- Segredos de deploy -\> variáveis e password manager; apps/klipper-api/.kamal/secrets contém referências e config/credentials.yml.enc é criptografado. A chave mestra não foi encontrada entre arquivos rastreados.

### Attacker Capabilities

- Visitante remoto pode enviar requisições e payloads aos endpoints públicos de autenticação e reset.
- Usuário autenticado controla seus parâmetros, IDs, dados financeiros e uploads, mas não deve ler ou alterar objetos de outro usuário.
- Código executado na origem do frontend pode ler o token de acesso, que é armazenado em cookie acessível ao JavaScript; os caminhos v-html examinados usam ícones constantes definidos em código, não valores de usuário.

### Security Objectives

- Operações protegidas exigem token access válido, não expirado e com versão atual.
- Leituras, escritas e associações financeiras permanecem limitadas ao usuário autenticado.
- Refresh e reset de senha não devem contornar expiração/revogação nem revelar existência de contas.
- Importações limitam o tamanho e o processamento e validam a integridade dos dados antes de persistir.

### Assumptions

- Escopo é o snapshot local autorizado no commit c157c374690e1e5f720ea15f88108ad2e963e8e7; revisão estática offline.
- Não foi encontrado SECURITY.md no repositório. O arquivo AGENTS.md fornece contexto operacional, mas não é política formal de segurança.
- Configuração efetiva de produção, validade de credenciais externas e comportamento em runtime permanecem fora da evidência disponível.

## Findings

### No findings

No findings were reported.
