# Verificações da versão 0.1.0

| Verificação | Resultado |
|---|---|
| Instalação a partir do lockfile | `npm ci` concluído com o cache local em modo offline. |
| TypeScript, testes principais e build | `npm run check` passou com Node v26.13.1 e npm 12.2.3. Foram 11 testes unitários e de integração, além de um teste de exclusão de arquivos via Git. |
| Controle de acesso e integridade | A integração cobriu sessão expirada e revogada, limites de login, CSRF, alterações de cargo, isolamento por autoria e turma, IDs fora do escopo, transições e versões, correções, CSV, retenção, rollback, reabertura do banco e restauração de cópia com WAL. |
| Bootstrap e recuperação | Ambos executados com banco temporário. Um segundo bootstrap no mesmo banco foi recusado e a senha provisória anterior foi invalidada na recuperação. A saúde, os assets na mesma origem e a ausência de rota para `.env` foram confirmados por injeção HTTP. |
| Tamanho do build | HTML 0,50 kB (0,32 kB gzip), CSS 8,57 kB (2,68 kB gzip), JS 256,22 kB (79,76 kB gzip). Medidas do Vite 6.4.6. |
| Contraste | Cálculo de luminância para textos principais, texto secundário, botões primários, erros, estados e anel de foco nos dois temas. Os 22 pares verificados ficaram entre 5,79:1 e 14,80:1. A revisão completa de acessibilidade continua pendente. |
| Navegador | `npm run test:e2e` foi bloqueado por `listen EPERM` na porta local antes de iniciar o Chromium. A abertura direta do Chromium no sandbox também falhou por permissão em socket. Os fluxos no navegador, incluindo responsividade e teclado, precisam ser validados localmente. |
| Docker | `docker compose config --quiet` passou com uma origem HTTPS de exemplo. O acesso ao daemon retornou permissão negada, bloqueando build e execução do container. O alvo Node 24 deve ser confirmado no ambiente local ou no CI. |
| Advisories de dependências | O registro de auditoria do npm ficou inacessível com `EAI_AGAIN`. Execute `npm audit` em um ambiente com acesso ao registry antes da publicação. |

Para repetir as verificações de navegador e container, consulte o [README](../README.md) e o [guia de instalação](instalacao.md). Os testes usam somente dados fictícios e bancos novos, temporários ou em memória.

Foram inspecionados o catálogo de skills, as pastas locais de configuração e os namespaces de ferramentas conectados. Firecrawl e a skill de documentação técnica foram usados para consultar as referências oficiais da ANPD, do Planalto e do SQLite no Node.js. As skills externas de design, motion e segurança citadas na solicitação não estavam disponíveis no catálogo. Nenhum agente adicional foi iniciado.

## Redesign Caderno Pedagógico

| Verificação | Resultado |
|---|---|
| `npm run check` | Passou. São 11 testes unitários e de integração, verificação do Git, TypeScript e build. |
| JavaScript inicial | De 79,76 kB para 80,44 kB gzip (+0,68 kB). O acréscimo vem das filas e dos controles de busca. |
| CSS | De 2,68 kB para 3,23 kB gzip (+0,55 kB). O acréscimo inclui a composição responsiva, os temas e o movimento reduzido. |
| Contraste calculado | 44 pares verificados. Mínimo de texto de 5,01:1 no claro e 6,24:1 no escuro. Mínimo de fronteiras de campos e foco de 4,23:1 no claro e 4,36:1 no escuro. |
| `npm run test:e2e` | O sandbox retornou `listen EPERM` em 127.0.0.1:3000 antes de abrir o Chromium. As quatro novas larguras e as capturas continuam pendentes. |
| `npm audit --audit-level=high` | O sandbox retornou `EAI_AGAIN` ao resolver o registry. Zero vulnerabilidades foi o resultado local informado para a versão anterior. O lockfile é idêntico. |

O roteiro de navegador mantém os fluxos dos quatro cargos e inclui as filas novas, pesquisa sem resultado e limpeza de filtros. Em CachyOS, com a demonstração encerrada, execute:

```bash
npm run check
CHROMIUM_BIN=/usr/bin/chromium E2E_SCREENSHOTS=1 npm run test:e2e
npm audit --audit-level=high
```

As capturas do roteiro usam a base fictícia do teste e ficam em `test-results/redesign/`. As resoluções são 375 × 812, 768 × 1024, 1440 × 900 e 1920 × 1080.
