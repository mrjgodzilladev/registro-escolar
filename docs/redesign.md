# Caderno Pedagógico

A interface foi revisada pelo código de login, navegação, registro, detalhes, turmas, matrículas, contas, relatórios, estados vazios, formulários e diálogos. No desenho anterior, professor, secretaria e direção iniciavam com os mesmos três contadores e o mesmo bloco de filtros abertos. Títulos grandes, caixas com contorno uniforme e etiquetas preenchidas ocupavam espaço antes das tarefas. O código também mostrava um atrito no cadastro: abrir a edição de uma matrícula colocava o formulário depois da lista.

## Três direções

| Direção | O que foi avaliado |
|---|---|
| Caderno pedagógico | Papel quente, verde e margem terracota. A metáfora funciona no índice lateral, nas linhas de separação e no espaço de escrita. Foi a escolhida por funcionar tanto no formulário quanto nas listas. |
| Secretaria contemporânea | Azul, cinzas claros e maior densidade. Adequada a cadastros e leitura de tabelas, porém com pouca distinção em relação à versão anterior. |
| Editorial educacional | Vinho e papel mais quente, com ênfase em documentos. Funciona para a leitura de uma ocorrência, mas o contraste entre títulos e comandos teria peso excessivo nas tarefas repetidas. |

Georgia dá o tom editorial aos títulos e à marca. A fonte de sistema mantém campos, listas e comandos legíveis. O tema escuro usa superfícies verdes acinzentadas e estados com texto explícito. O símbolo do caderno foi refeito como SVG local.

## Decisões por perspectiva

| Perspectiva | Decisão aplicada |
|---|---|
| Direção criativa | Usar margem, índice e superfície de escrita como partes reconhecíveis de um mesmo caderno. |
| Web design | Reduzir o tamanho dos títulos e reservar as superfícies marcadas para a escrita e a leitura do relato. |
| Produto | Dar a cada cargo uma tarefa inicial e preservar os caminhos secundários no índice. |
| UX | Deixar a busca à vista e recolher os filtros de turma, período e categoria. |
| UX writing | Usar confirmações como “Ocorrência registrada” e explicar o que fica disponível depois de arquivar uma matrícula. |
| Frontend | Usar controles nativos, CSS responsivo e animações curtas ligadas a ações. |
| Acessibilidade | Dar nome às filas, tornar a seleção perceptível, respeitar movimento reduzido e encaminhar o foco ao editor ou à turma aberta. |
| Engenharia | Reusar as consultas e estados já existentes. Manter a chave de deduplicação e o fluxo de autorização. |
| Professor de escola pública | Mostrar a ação de registro e priorizar campos nativos que funcionem em equipamentos modestos. |
| Professor de escola privada | Distinguir os fatos, as complementações e o pedido de correção na ficha do registro. |
| Secretaria | Começar pela fila Recebidas e mostrar o formulário de matrícula acima da lista. |
| Direção | Começar com casos em acompanhamento e dar acesso direto a Em análise, Concluídas e Todas. |
| Pessoa com pouca experiência tecnológica | Usar rótulos completos e mostrar o próximo passo quando a lista estiver vazia. |
| Crítica visual | Remover contadores passivos e substituir cartões repetidos por pautas, listas e texto de situação. |

## Referências consultadas

A leitura dos sites públicos ajudou a comparar estrutura, navegação e uso de demonstrações. A consulta textual ofereceu evidência parcial sobre tipografia e animações. As áreas autenticadas ficaram fora do exame.

- A reunião de documentos e conhecimentos no Notion e a separação de documentos, tarefas e notas no Craft sugerem um índice curto e um espaço de escrita reconhecível. A tipografia local foi escolhida em função da rotina do Registro Escolar. [Notion](https://www.notion.com/) · [Craft](https://www.craft.do/)
- Os projetos de exemplo do Basecamp mostram a utilidade de nomear ações pelo trabalho da pessoa. A página do Classroom examina o trabalho pela perspectiva de quem ensina. Essas referências orientaram os nomes “Minhas turmas”, “Recebidas” e “Providências”. [Basecamp](https://basecamp.com/) · [Google Classroom](https://classroom.google.com/)
- As amostras de atividade do Linear juntam estado, autoria e mudanças de forma compacta. A apresentação em passos da Greptile funciona para explicar um produto em uma página pública. No caderno, o histórico usa linhas curtas e o formulário fica inteiro em uma página. [Linear](https://linear.app/) · [Greptile](https://www.greptile.com/)
- As galerias React Bits e Uiverse ajudam a comparar efeitos e estados isolados. Para preenchimento e consulta repetidos, os movimentos adotados acompanham eventos como abrir um menu, expandir filtros ou confirmar o envio. Os controles e as transições são nativos. [React Bits](https://reactbits.dev/) · [Uiverse](https://uiverse.io/)

O catálogo local e os plugins disponíveis foram inspecionados. As skills externas de design e motion citadas na solicitação estavam ausentes. A skill Firecrawl foi usada para consultar as referências públicas.

## Antes e depois

| Antes | Depois |
|---|---|
| Três contadores e os mesmos filtros para os cargos escolares | Fila inicial por trabalho e busca abaixo do título. Professor acessa “Meus registros” e “Minhas turmas”. |
| Caixas repetidas na listagem e nos cadastros | Linhas contínuas para leitura. Papel marcado na ficha de ocorrência e na edição de matrícula. |
| Busca auxiliar e seleção apareciam juntas | Seleção nativa aparece primeiro. Busca por nome abre quando a lista exige. |
| Abertura de matrícula abaixo da lista | Edição acima da lista, com foco no título e campos próximos à ação. |
| Administração organizada em torno de “Contas individuais” | Contas com descrição das tarefas de acesso. Conteúdo escolar fica nos perfis autorizados. |

A inspeção final encontrou uma hierarquia mais próxima do trabalho escolar: escrever um relato, encaminhar uma pendência ou acompanhar uma decisão. A composição e o conforto de uso ainda precisam de inspeção em navegador e com teclado. [Verificações](verificacoes.md)
