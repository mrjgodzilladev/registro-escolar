# Registro Escolar

Um livro de ocorrências para a rotina da escola. O professor registra o que aconteceu e consulta seus registros. A secretaria acompanha o que chegou, e a direção registra as providências.

## Testar no CachyOS

Com Node.js 24 LTS ou 26, npm e Git disponíveis, abra o terminal na pasta do projeto.

```bash
node --version
npm ci
npm run check
npm run demo
```

Abra **http://localhost:3000**. O terminal informa o caminho de `acesso.txt`, com contas e senhas aleatórias de professor, secretaria, direção e administração. Para encerrar, use Ctrl+C. O banco de demonstração é descartável, tem apenas dados fictícios e fica em um diretório novo dentro de `/tmp`.

Para testar com Chromium, instale os pacotes `chromium` e `chromedriver` caso ainda faltem. Encerre a demonstração antes de executar os testes de navegador, que usam as portas locais 3000 e 9515.

```bash
sudo pacman -S --needed chromium chromedriver
CHROMIUM_BIN=/usr/bin/chromium npm run test:e2e
```

## Criar uma instância local

```bash
cp .env.example .env
npm run build
npm run admin -- administrador "Administrador local"
npm start
```

Entre pelo endereço local com a senha provisória exibida no terminal. Escolha uma senha nova e entre novamente. Em **Contas**, crie os acessos individuais da secretaria, direção e professores. A secretaria cadastra a turma e o aluno e vincula o professor à turma. Cada conta precisa trocar a senha no primeiro acesso.

Antes de usar dados reais, a escola precisa definir quem terá acesso, por quanto tempo os registros serão guardados e como vai proteger os dados dos estudantes.

- [Instalação e operação](docs/instalacao.md)
- [Segurança, acesso e privacidade](docs/seguranca-e-privacidade.md)
- [Backup e restauração](docs/backup.md)
- [Decisões do MVP](docs/decisoes.md)
- [Redesign do caderno e fluxos por cargo](docs/redesign.md)
- [Verificações](docs/verificacoes.md)

O código está sob a [licença MIT](LICENSE).
