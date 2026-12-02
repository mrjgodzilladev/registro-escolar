# Backup e restauração

A rotina usa a API de backup do SQLite para copiar uma visão consistente da base, inclusive com WAL ativo. O comando verifica integridade e chaves estrangeiras da cópia. Use um diretório novo para cada operação. Execute com a mesma conta do serviço ou com acesso estritamente controlado ao banco. [API SQLite do Node.js](https://nodejs.org/docs/latest-v24.x/api/sqlite.html#sqlitebackupsource-db-path-options)

## Criar backup

Instalação local, com o `DB_PATH` da instância definido em `.env` ou exportado no ambiente.

```bash
mkdir -p -m 700 backups
npm run backup -- create backups/copia-01
```

Instalação Docker.

```bash
docker compose exec registro node scripts/backup.ts create /var/lib/backups/copia-01
```

Transfira o arquivo de saída por um canal protegido, criptografe a cópia com as chaves da instituição e revise quem pode restaurá-la. O aplicativo cria uma cópia SQLite convencional. O volume de backups local destina-se ao preparo da cópia e precisa da mesma proteção aplicada ao banco. Mantenha uma cópia protegida fora do servidor e teste periodicamente a recuperação.

## Restaurar

1. Escolha e verifique a cópia com a versão compatível da aplicação. Pare o serviço que receberá a recuperação e preserve o banco atual e seus arquivos auxiliares na área restrita de contingência.
2. Restaure para um caminho novo. As sessões da cópia são removidas automaticamente.

   ```bash
   npm run backup -- restore backups/copia-01/registro.sqlite backups/restaurado-01
   ```

   No Docker, prepare a restauração em outro serviço temporário sem porta pública, com os mesmos volumes e permissões. Encerre o serviço antes da troca.

   ```bash
   docker compose stop registro
   docker compose run --rm --no-deps registro node scripts/backup.ts restore /var/lib/backups/copia-01/registro.sqlite /var/lib/registro/restaurado-01
   ```

3. Em ambiente restrito, reaplique correções, eliminações, desativações e mudanças de privilégios feitas após a data da cópia. Redefina credenciais conforme necessário. Mantenha um registro institucional protegido das decisões posteriores à data da cópia durante a janela em que cópias anteriores podem ser restauradas. Limite esse registro aos dados indispensáveis e descarte-o junto das cópias correspondentes.
4. Aponte `DB_PATH` para o arquivo novo, por exemplo `backups/restaurado-01/registro.sqlite` localmente ou `/var/lib/registro/restaurado-01/registro.sqlite` com `DB_PATH_CONTAINER` no Compose. Suba o serviço apenas na rede de validação até concluir o passo anterior. Manter um caminho novo evita a reutilização dos arquivos WAL/SHM do banco anterior. Valide permissões, contas, registros e a saúde do serviço antes de expô-lo.
5. Guarde ou elimine a cópia substituída conforme a política e as obrigações da escola. Remova cópias intermediárias expiradas, inclusive snapshots de volumes. Controle acesso às chaves e avalie descarte criptográfico quando compatível com a política e o sistema de armazenamento.
