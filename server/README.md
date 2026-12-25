Para **Vercel**, use [VERCEL-LEIA-ME.md](../VERCEL-LEIA-ME.md). Este guia é para VPS/Railway e localhost.

# Vitra Leads · hospedagem e localhost

Esta distribuição roda em servidor próprio, sem autenticação ou hospedagem do ChatGPT. O nome escolhido é **appvitraleads.com.br**. O domínio não foi comprado nem configurado por este pacote. Sua disponibilidade e o registro final precisam ser confirmados no [Registro.br](https://registro.br/).

## Hospedagem no Railway

1. Crie/conecte sua conta em [Railway](https://railway.com/). Para manter o serviço ativo com domínio próprio, confira o plano e os limites na página de [preços](https://railway.com/pricing). O plano Hobby tem compromisso mínimo de US$ 5/mês, com cobrança adicional se o consumo ultrapassar o valor incluído. Nenhuma assinatura é contratada por este pacote.
2. Crie um projeto e um único serviço usando `deploy/Dockerfile` (ou o Dockerfile do pacote de servidor). É possível publicar o diretório pela CLI `railway up`, ou usar um repositório GitHub privado. O arquivo `compose.yml` é uma alternativa para VPS; no Railway, crie apenas o serviço da aplicação, pois o provedor gerencia HTTPS.
3. **Antes da primeira inicialização, anexe um volume persistente em `/data`.** Configure uma única instância/réplica. O SQLite e a chave de proteção precisam sobreviver aos deploys; armazenamento temporário não serve para a base de clientes.
4. Nas variáveis privadas do serviço, configure:

   | Variável | Valor |
   | --- | --- |
   | `DATA_DIR` | `/data` |
   | `PUBLIC_URL` | URL HTTPS exata gerada pelo Railway; depois, `https://appvitraleads.com.br` |
   | `VITRA_ADMIN_EMAIL` | Seu e-mail de administrador |
   | `VITRA_ADMIN_NAME` | Seu nome |
   | `VITRA_ADMIN_PASSWORD` | Sua senha inicial, com 6 a 128 caracteres |
   | `TRUST_PROXY` | `true` |

   O Railway fornece `PORT`. O aplicativo escuta nessa porta. As senhas e chaves não devem ser colocadas no código, imagem Docker ou conversas públicas.
5. Publique e configure a verificação HTTP em `/healthz`. O servidor só inicia com o administrador preparado; não existe cadastro público capaz de assumir a administração. Após o primeiro acesso, remova `VITRA_ADMIN_PASSWORD` das variáveis do serviço. A conta e sua senha continuam salvas no banco.
6. Registre o domínio na sua conta do Registro.br. Em Networking, adicione `appvitraleads.com.br` ao serviço. Copie **exatamente os registros DNS apresentados pelo Railway** para o provedor DNS do domínio. Não use IP ou CNAME inventado. Se o provedor não aceitar o CNAME solicitado no domínio raiz, use DNS com ALIAS/flattening ou um subdomínio como `app.appvitraleads.com.br` e ajuste `PUBLIC_URL`.
7. Aguarde a validação de DNS e a emissão do HTTPS. Atualize `PUBLIC_URL` para o endereço final e publique novamente. Confira apresentação, login, cadastro pendente, aprovação e busca com sua chave de API.
8. Configure os backups do volume no provedor. Não habilite várias réplicas do serviço com este banco SQLite.

Não use arquivos `railway.toml`/`railway.json` novos: o provedor descontinuou esse modo de configuração para novos serviços. Este pacote usa Dockerfile e configurações do serviço.

## Servidor VPS com Docker

Requer Linux com Docker Engine e Compose, domínio registrado e portas 80/443 acessíveis.

```sh
cp server/env.example .env.server
# Edite .env.server: DOMAIN, PUBLIC_URL, e-mail, nome e senha inicial.
docker compose up -d --build
docker compose logs --tail=50 app
```

No DNS, aponte o domínio para o IP público real da VPS, fornecido pela sua hospedagem. O Caddy emite e renova o certificado HTTPS. A aplicação não expõe sua porta diretamente na internet. Depois do primeiro acesso, remova a senha inicial de `.env.server` e recrie o serviço. Preserve o arquivo privado e nunca o envie ao Git.

## Localhost no Windows

O instalador Windows já entregue continua sendo a opção com runtime incluído. Para executar esta distribuição por código, instale [Node.js 24 LTS](https://nodejs.org/), abra a pasta em um terminal e execute:

```sh
npm run server:local
```

Também pode abrir `server/Iniciar-Localhost.cmd`. No primeiro uso, o terminal pede nome, e-mail e senha sem exibi-la. Depois, abra **http://localhost:8090**. A aplicação só aceita conexões do próprio PC e salva a base em `.server-data`. Ctrl+C encerra o serviço. O computador precisa estar ligado para usar localhost.

Localhost e hospedagem têm bancos independentes. Não existe sincronização automática. Para levar clientes de uma instalação à outra, exporte o backup JSON no painel e importe no destino; a importação adiciona os registros ausentes. Para cada usuário, importe no painel da conta correta.

## Dados, atualizações e e-mail

- Cada usuário aprovado possui sua própria base. Cadastros novos aguardam aprovação em **Usuários e acessos**.
- As chaves de Google/Geoapify podem ser configuradas em cada conta. Os limites e preços do provedor continuam valendo.
- O Resend não está conectado automaticamente. Configure a chave e o remetente verificado em **Usuários e acessos**, ou nas variáveis privadas `RESEND_API_KEY` e `MAIL_FROM`. Os avisos de cadastro vão para `vitrabr.dev@gmail.com` quando o envio estiver conectado.
- Banco: `DATA_DIR/vitra-leads.sqlite`. Chave de proteção: `DATA_DIR/encryption-key`. Um backup completo precisa preservar os dois. Faça snapshot consistente do volume com a aplicação parada ou use a ferramenta de backup do provedor. Não copie apenas o arquivo SQLite enquanto ele estiver em uso com WAL.
- Para atualizar, publique a nova imagem mantendo o volume. Não apague o volume e não use `docker compose down -v` se quiser manter os dados.
- A migração do site atual não é automática. O sistema hospedado começa com uma base nova, a menos que você importe seus backups.

## Validação desta entrega

Os testes automatizados verificam login HTTPS com cookie protegido, cadastro pendente, aprovação, isolamento de bases e preservação dos dados após reinício. Também verificam bloqueio de origem/Host inválidos, impossibilidade de assumir a administração pela rota pública e proteção contra substituição silenciosa de uma chave perdida. A publicação real, o domínio, o DNS e o HTTPS dependem da conta de hospedagem conectada e do domínio registrado.
