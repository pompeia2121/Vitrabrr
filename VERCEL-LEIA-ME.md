# Vitra Leads na Vercel

Este projeto usa **Vercel Functions + Turso/libSQL** para a versão online. Localhost e desktop continuam com SQLite local. Os bancos são independentes.

## Publicar

1. Coloque **os arquivos deste ZIP diretamente na raiz do repositório**. `package.json`, `package-lock.json`, `vercel.json`, `api/`, `hosting/`, `scripts/`, `src/`, `data/` e `drizzle/` devem estar no mesmo nível. Não envie apenas parte das pastas.
2. Na Vercel, importe o repositório ou use o projeto existente. Em Settings > Build and Deployment, escolha **Other**, Node.js **24.x**, Root Directory na pasta que contém `package.json`, Install Command **npm ci**, Build Command **npm run build:vercel**, Output Directory **public**. O `vercel.json` já declara os comandos. Desative a seleção anterior de **Container/Docker**.
3. O Dockerfile da VPS fica em `deploy/Dockerfile`. **Não use esse Dockerfile para publicar a versão de funções da Vercel.** O erro `COPY scripts/assemble.mjs ... no such file` indica que o arquivo estava ausente da raiz enviada ou que a pasta de build estava incorreta. Nesta versão, o build é feito pelo Node, com o código-fonte completo.
4. Crie e conecte um banco **Turso** ao projeto pela integração da Vercel: [Turso na Vercel](https://vercel.com/integrations/turso). No dashboard do projeto, abra Storage/Marketplace, escolha Turso e conclua o vínculo com sua conta. Se preferir configurar pelo provedor, crie um banco em [Turso](https://turso.tech/) e cadastre as variáveis no passo seguinte. A criação depende da sua conta e das condições do provedor; o pacote não contém um banco ou credenciais de demonstração.
5. Em Settings > Environment Variables, configure **Production**:

   | Nome | Valor |
   | --- | --- |
   | `TURSO_DATABASE_URL` | URL `libsql://...` do banco criado |
   | `TURSO_AUTH_TOKEN` | Token desse banco, mantido privado |
   | `SETTINGS_ENCRYPTION_KEY` | 32 bytes aleatórios em base64, gerados uma única vez |
   | `VITRA_ADMIN_EMAIL` | Seu e-mail de administrador |
   | `VITRA_ADMIN_NAME` | Seu nome |
   | `VITRA_ADMIN_PASSWORD` | Senha inicial de 6 a 128 caracteres |
   | `PUBLIC_URL` | URL HTTPS principal do projeto, sem caminho |

   O arquivo `hosting/vercel/env.example` contém os nomes, sem segredos. A URL de deploy também é reconhecida pelas variáveis de sistema da Vercel. Use **outro banco e outra chave** em Preview/Development se quiser testar cadastros nesses ambientes.

   Gere a chave em um terminal privado:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

   Guarde a chave original. Não a troque em cada deploy: ela protege senhas e chaves de API. Se ela já estiver configurada no projeto, preserve o valor existente. Não compartilhe tokens ou senhas em chat nem no Git.
6. Faça **Redeploy** depois de salvar as variáveis. No primeiro acesso à API, o sistema aplica as migrações e cria apenas o administrador definido nas variáveis. Nenhum visitante pode assumir essa conta pelo formulário público. A apresentação pode carregar antes da conexão ao banco; isso não significa que o login já esteja liberado.
7. Entre em `/login`. Quando a conta administradora estiver funcionando, remova `VITRA_ADMIN_PASSWORD` das variáveis e faça outro deploy; a senha continua protegida no banco. Não remova `SETTINGS_ENCRYPTION_KEY`.
8. Seu amigo entra em `/registrar`, cria a conta e aguarda. Você aprova em **Usuários e acessos**. Ele recebe uma base própria e não tem acesso à administração ou aos seus clientes.
9. Em Deployment Protection, confira que a URL de **produção** não exige login da equipe Vercel para visitantes. A conta do seu amigo deve ser criada no Vitra Leads. Mantenha a proteção de previews se desejar.

## Chaves de busca e e-mail

Depois de aprovar os usuários, cada conta pode cadastrar a própria chave de Google Places ou Geoapify em Configurações. Limites, disponibilidade e possíveis cobranças continuam sendo os do provedor. Um telefone, sozinho, não comprova WhatsApp.

Para avisos de cadastro por e-mail, conecte Resend e um remetente verificado em **Usuários e acessos**, ou use `RESEND_API_KEY` e `MAIL_FROM`. O destinatário continua `vitrabr.dev@gmail.com`. Sem Resend conectado, os pedidos ficam registrados no painel e o e-mail fica pendente; não há confirmação falsa de envio.

## Testar

```sh
npm ci
npm run build:vercel
npm test
```

O build não depende de um banco nem escreve dados de usuários em arquivos. Os testes verificam as migrações, transações atômicas, login seguro, cadastro, aprovação, isolamento entre contas e persistência após uma nova instância da função. A verificação real de busca e entrega de e-mail exige as chaves do usuário.

## Corrigido nesta versão

- Build de funções da Vercel separado do Docker da VPS, com lockfile e Node 24 fixado.
- Script de build cria a pasta do worker se ela estiver ausente.
- Build do projeto sem dependência de Bash para funcionar também no Windows.
- API, apresentação, login e painel roteados pela mesma função, com CSP e cookies HttpOnly/Secure.
- Banco remoto compartilhado entre execuções, sem SQLite temporário em `/tmp` e sem perda de dados a cada deploy.
- Migrações e criação do administrador seguras contra inicialização simultânea; lotes de gravação com rollback completo em caso de erro.
- Validação da chave de proteção para evitar substituição silenciosa de uma chave que já protege o banco.
- Continuação curta das buscas ligada ao `waitUntil` da Vercel; o painel retoma etapas pendentes enquanto estiver aberto.
- Erros de configuração de banco e de chave informados sem revelar segredos.
- Removido o envio de mensagens a tradutores externos. Os seis idiomas integrados mantêm o português correspondente; textos personalizados têm revisão manual.

Não existe sincronização automática com o app Windows ou com o site antigo. Para transferir clientes, exporte e importe backups na conta correspondente. Não copie arquivos SQLite locais para a pasta pública da Vercel.
