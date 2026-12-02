# Decisões do MVP

As perspectivas abaixo orientaram as escolhas de projeto. São análises de requisitos e riscos, sem entrevistas com pessoas ou instituições.

| Perspectiva | Necessidade e escolha |
|---|---|
| Engenharia de software | Corrigir sem perder histórico. Versionar alterações e validar transições em transação. |
| Arquitetura | Disponibilidade em infraestrutura pequena. Usar um processo e um SQLite por escola. |
| Desenvolvimento full-stack | Integração que seja testável de ponta a ponta. Servir app e API na mesma origem e compartilhar estados e cargos em TypeScript. |
| Frontend | Prevenir duplo toque e preservar texto em falhas de rede. Manter o formulário na memória durante a sessão, bloquear o botão enquanto salva e enviar uma chave de deduplicação. |
| Backend | Impedir relacionamentos incoerentes. Verificar vínculos e adicionar constraints para a matrícula histórica, turma e aluno. |
| Web design | Dar aparência de caderno. Usar fundo de papel, títulos serifados, divisórias de pauta e um ícone de caderno. |
| Product design | Poucas etapas para quem está em aula. Escolher turma e aluno, registrar os fatos e confirmar. |
| Cibersegurança | Evitar acesso por ID adulterado e proteger contas. Usar verificação server-side por operação, cookie seguro e revogação de sessões. |
| Infraestrutura | Operar sem serviço de banco separado. Usar volumes, healthcheck e backup com suporte a WAL. |
| Privacidade | Minimizar campos e permitir eliminação. Limitar dados cadastrais e excluir conteúdo e histórico mediante autorização. |
| Direção | Entender pendências e registrar decisões justificadas. Organizar estados e permitir reabertura com motivo. |
| Secretaria | Corrigir matrículas, manter turmas e registrar providências administrativas. Separar ações cadastrais dos estados da ocorrência. |
| Professor de escola pública | Usar conexão instável e equipamento modesto. Evitar mídia e dependências de serviços remotos. |
| Professor de escola privada | Distinguir fato, encaminhamento e decisão, com autoria clara. Registrar cada contribuição separadamente. |
| Coordenação pedagógica | Consultar fatos e acompanhar ações em andamento. Atribuir uma conta no perfil institucional compatível com a responsabilidade definida pela escola. |
| Pessoa com pouca experiência digital | Entender campos e erros e usar teclado. Priorizar rótulos diretos, botões grandes e estados vazios acionáveis. |
| Aluno | Evitar exposição e rótulos. Restringir contexto e orientar relatos de fatos observáveis. |
| Responsável legal | Poder solicitar acesso ou correção por canal da escola. Oferecer procedimentos institucionais documentados para resolver esses pedidos. |
| Manutenção open-source | Reproduzir configuração e teste sem dados reais. Versionar esquema, lockfile e testes e isolar demonstração e bancos temporários. |

O professor perde acesso a registros da turma quando o vínculo é removido ou a turma arquivada. A secretaria e a direção preservam o histórico escolar. A exportação atende ao acompanhamento por contagens agregadas. São quatro cargos fixos, com atribuição por conta e escopo escolar único.
