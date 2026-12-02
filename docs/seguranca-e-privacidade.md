# Segurança e privacidade

O Registro Escolar guarda uma ocorrência, seu contexto e os encaminhamentos da equipe. A instituição define finalidades, base legal, acesso, prazos e atendimento aos titulares. Avalie cada finalidade e o melhor interesse de crianças e adolescentes com a assessoria responsável. Consulte os princípios, direitos e regras de tratamento na [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) e as orientações oficiais da [ANPD](https://www.gov.br/anpd/).

Os controles deste projeto apoiam essa avaliação. A implantação institucional depende de análise jurídica e operacional, controle de acesso privilegiado e validação de segurança no ambiente de uso.

## Matriz de acesso

| Capacidade | Professor | Secretaria | Direção | Admin técnico |
|---|---|---|---|---|
| Consultar turmas e alunos | Turmas ativas vinculadas, nomes dos alunos ativos | Instância escolar | Instância escolar | — |
| Gerir turmas, vínculos e matrículas | — | Sim | — | — |
| Criar ocorrências | Matrículas ativas em turma vinculada | Matrículas ativas | Matrículas ativas | — |
| Consultar registros e complementações | Próprios registros em turma ativa ainda vinculada | Acompanhamento administrativo da instância | Acompanhamento escolar da instância | — |
| Complementar registro aberto ou pedir correção | Com o mesmo escopo da consulta | Sim | Sim | — |
| Encaminhar registro aberto | — | Sim | Sim | — |
| Corrigir fatos, mudar situação e reabrir | — | — | Sim | — |
| Exportar resumo e configurar categorias | — | — | Sim | — |
| Configurar retenção e executar eliminação | — | — | Sim | — |
| Criar contas, atribuir cargos, redefinir senhas e revogar sessões | — | — | — | Sim |

Os cargos institucionais amplos pressupõem atribuição a pessoas com responsabilidade pela escola inteira. Use contas designadas e revise as atribuições periodicamente. A verificação de servidor é obrigatória inclusive para IDs informados diretamente. Mudança de cargo, desativação, redefinição e troca de senha encerram sessões. A alteração de função do próprio administrador precisa da intervenção de outra conta administrativa.

Operadores do servidor, banco e backups têm capacidades privilegiadas, inclusive para ler o conteúdo ou alterar contas diretamente. Restrinja acesso ao host, Docker e volumes, revise trilhas operacionais, separe funções quando possível e proteja também o acesso administrativo com MFA ou controle equivalente. O MVP não inclui MFA próprio. A administração de contas pode criar ou recuperar acessos com cargos escolares. A instituição deve supervisionar essas concessões e a entrega de senhas provisórias.

## Inventário de dados

| Dados | Finalidade |
|---|---|
| Nome e identificador escolar interno do aluno | Identificar a matrícula e evitar confundir estudantes com nomes iguais. Professores recebem apenas nome e identificadores técnicos para a seleção. |
| Nome, série, turno e ano letivo da turma | Localizar a turma e manter o contexto escolar. |
| Vínculos de professores e datas de matrícula | Autorizar ações e preservar o vínculo que constava no momento do registro. |
| Nome, usuário, cargo e ativação da conta | Atribuir autoria e limitar permissões. |
| Hash de senha com sal individual, prazo provisório e flag de troca | Verificar identidade e exigir troca da senha provisória em até 24 horas. |
| Hash do token de sessão, criação e último uso | Verificar e expirar acesso com revogação. O token original fica no cookie privado. |
| Aluno, matrícula, turma, categoria, autoria, datas, fatos e situação | Registrar e acompanhar a ocorrência. |
| Complementações, encaminhamentos, correções, transições, autor e justificativa | Registrar providências e tornar mudanças rastreáveis. |
| Eventos administrativos, ator, data e identificador opaco quando necessário | Acompanhar ações como concessão de cargo, exportação e eliminação. |
| Prazo de retenção | Definir quando um registro concluído fica elegível para eliminação. |

Tudo fica no SQLite local e em cópias mantidas pela instituição. O navegador persiste apenas a preferência de tema. Descrições livres podem conter dados sensíveis. Oriente a equipe a registrar fatos necessários, trate os campos como confidenciais e use a correção ou eliminação autorizada quando pertinente. Organize um canal institucional para pedidos de alunos e responsáveis e verifique a identidade e a legitimidade de cada solicitante.

## Correção, exportação e ciclo de vida

- Abra a ocorrência, selecione **Pedido de correção** e explique o que precisa ser revisto. A direção pode corrigir o relato com justificativa. O texto anterior e o novo ficam no histórico, e a autoria e a data originais continuam registradas. Use complementações para novos fatos. Quando uma associação incorreta exigir remoção, a direção pode eliminar o registro após avaliação e a equipe pode redigir um novo, se necessário.
- Em **Relatórios e guarda**, selecione finalidade e período de até 93 dias para exportar a contagem por data UTC, turma, categoria e situação. O CSV pode permitir inferências em turmas pequenas. Restrinja quem recebe o arquivo, armazene-o sob controle institucional e elimine-o no prazo definido.
- Configure o prazo institucional de registros concluídos e de eventos de auditoria em **Relatórios e guarda**. O prazo das ocorrências começa na conclusão mais recente. Confira as obrigações de guarda e a existência de registros sob retenção excepcional antes de executar a limpeza em lote. Havendo retenções excepcionais, suspenda o lote e faça apenas eliminações individuais autorizadas. Resolva pendências abertas em revisões periódicas.
- A direção pode eliminar uma ocorrência em seus detalhes ou os dados de um aluno arquivado em **Relatórios e guarda**. A eliminação remove complementações, correções e eventos associados da base ativa por transação. A limpeza em lote elimina também eventos administrativos antigos conforme o prazo configurado. As ações novas registram autoria e data sem guardar o conteúdo eliminado.
- O SQLite usa `secure_delete`. A eliminação lógica e o descarte de backups e mídias são etapas diferentes. Aplique a política a backups, WAL, snapshots do host e CSVs exportados. Classifique cópias legadas com acesso restrito, expire-as no prazo aprovado e faça a reconciliação antes de restaurar. Veja o [procedimento de backup](backup.md).

## Resposta a incidentes

Isole o serviço afetado, preserve evidências em local restrito e informe os responsáveis institucionais pela resposta a incidentes. Identifique contas, registros e backups potencialmente afetados. Revogue os acessos afetados, troque credenciais por canal seguro, verifique a origem da falha e valide uma restauração antes de retomar a operação. A instituição avalia o risco e as obrigações de comunicação aos titulares e à ANPD conforme suas regras aplicáveis. [ANPD](https://www.gov.br/anpd/)

O Fastify é executado com logging de solicitações desativado. Configure proxies e coletores para evitar consultas, corpos, cookies e credenciais. Separe eventos operacionais de evidência institucional e aplique revisões periódicas aos acessos privilegiados.
