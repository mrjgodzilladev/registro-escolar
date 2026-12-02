# Instalação e operação

## Instância local

Siga o [README](../README.md) para instalar e testar no CachyOS. O alvo de produção é **Node.js 24 LTS**, com TypeScript executado pelo suporte nativo do Node. O Vite compila a interface e o Fastify a serve na mesma origem da API. O Node 26 também é aceito e foi usado nas verificações deste pacote.

`npm run demo -- 3001` permite executar a demonstração em outra porta. Use o endereço `localhost` mostrado no terminal para que o cookie e a origem da API coincidam. A demonstração sempre cria um diretório temporário novo e ignora `DB_PATH` e `.env`. Depois de encerrar, remova apenas o diretório descartável informado pelo comando.

## Debian com Docker e Nginx

1. Use uma instância e um conjunto de volumes por escola. Configure HTTPS no Nginx do host, substitua o domínio e os caminhos de certificado do [exemplo](nginx.conf) e valide com `nginx -t`. Adapte a porta do upstream caso escolha outra porta local.
2. Defina `PUBLIC_ORIGIN` com a origem pública HTTPS exata, sem barra final. Se necessário, exporte `REGISTRO_PORT` (padrão 3000), `REGISTRO_MEMORY` (384m), `REGISTRO_CPUS` (1.0), `SESSION_IDLE_MIN` (30) e `SESSION_MAX_MIN` (600). Os valores de sessão são em minutos.
3. Construa e inicie. Use um terminal privado para receber a senha provisória.

```bash
export PUBLIC_ORIGIN=https://ocorrencias.example
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose exec registro node scripts/manage.ts administrador "Administrador inicial"
```

4. Entre pelo domínio HTTPS, troque a senha provisória e crie as demais contas. Proteja as contas privilegiadas com MFA em uma camada de acesso institucional ou com controle equivalente avaliado pela instituição. Preserve a autenticação individual da aplicação.
5. Teste os fluxos com dados totalmente fictícios. Antes de qualquer uso real, configure a retenção, faça um teste de restauração e aplique os controles do [guia de segurança](seguranca-e-privacidade.md).

No Compose, o proxy é tratado como intermediário e a aplicação ignora cabeçalhos de identificação do cliente por padrão. O limite por usuário de login continua funcionando atrás dele. Em instalação nativa, `TRUST_LOOPBACK_PROXY=1` só se aplica quando um proxy controlado em loopback for o único caminho externo e substituir `X-Forwarded-For`. Endereços encaminhados por outros pares são ignorados. Mantenha o backend isolado no host e evite redes Docker compartilhadas com serviços de outra instituição.

O volume `dados` é gravável pelo usuário do container e contém o SQLite, WAL e SHM. O serviço roda sem root e o restante do filesystem é somente leitura. O endpoint `/health` retorna apenas o resultado da verificação de disponibilidade.

Antes de atualizar, siga o [guia de backup](backup.md). Mantenha uma janela de manutenção para atualizações de esquema. Inspecione dependências e imagens antes de cada publicação e acompanhe correções das versões utilizadas.


## Recuperar acesso administrativo

Use o procedimento de redefinição em **Contas** quando outra conta administrativa estiver disponível. Em contingência, um operador autorizado pode redefinir a senha de um administrador ativo no host. Pare o serviço, confirme o caminho do banco, execute em terminal privado e registre a intervenção por meio da instituição.

```bash
npm run admin -- --recover administrador
```

Em instalação Docker parada, execute `docker compose run --rm --no-deps registro node scripts/manage.ts --recover administrador`. A senha provisória expira em 24 horas e as sessões anteriores são revogadas. Reinicie o serviço e conclua a troca de senha.
