# Vitra Leads

Para hospedar na **Vercel**, siga [VERCEL-LEIA-ME.md](./VERCEL-LEIA-ME.md). A versão online usa funções Node.js e banco remoto Turso. Para VPS, use `deploy/Dockerfile` e `compose.yml`.

# Vitra Prospecta

Sistema privado de prospecção, com o visual das referências: início, nova busca, histórico, leads, ficha lateral, funil e mensagens da Vitra.

## Usar online

O site publicado tem acesso restrito à conta proprietária do ChatGPT. Uma aba anônima pede login; ela não substitui controle de acesso. Abra Configurações, cole sua chave do Google Places e clique em **Testar e salvar**. O teste faz uma consulta real e pode gerar cobrança na sua conta Google. Depois abra Nova busca e escolha segmento, país e área de busca (região, estado, cidade ou raio).

A chave é cifrada com AES-GCM no servidor e nunca devolvida ao navegador. A chave mestra fica no ambiente de hospedagem, fora do código e do banco.

## Rodar no seu computador

Instale Node.js 24 ou superior. Extraia este projeto e abra o terminal na pasta:

```sh
npm start
```

Acesse **http://localhost:8090**. Não há dependências para instalar. No Windows, pode abrir `scripts/start-windows.bat`.

No localhost também é possível salvar a chave na tela Configurações. Alternativamente, copie `.env.example` para `.env` e preencha `GOOGLE_PLACES_API_KEY`. Nunca envie o arquivo `.env` para GitHub ou para outras pessoas.

O servidor local escuta apenas na interface de loopback. Os dados locais ficam em `.local/prospecta.sqlite`; a chave mestra local fica em `.local/encryption-key`. Faça backup dos dois juntos se quiser preservar sua configuração. A versão online e o localhost têm bancos independentes.

## Google Cloud

- Ative **Places API (New)** no projeto da sua chave.
- Vincule faturamento e configure limites de orçamento/cota no Google Cloud.
- Restrinja a chave ao serviço Places API. As chamadas partem do servidor, portanto restrição por HTTP referer de navegador não se aplica. Para restringir IP, é necessário um servidor com IP de saída fixo, não garantido nesta hospedagem.
- A máscara de campos inclui telefone, site e avaliação; o Google cobra conforme os campos e a sua tabela vigente. Não há promessa de gratuidade.

Documentação: https://developers.google.com/maps/documentation/places/web-service/text-search
Políticas: https://developers.google.com/maps/documentation/places/web-service/policies

## Funcionalidades e limites

- Busca oficial por até cinco segmentos, com 249 países/territórios selecionáveis. Brasil: cinco regiões e 27 UFs; sugestões de municípios do IBGE. Outros países: informe estado/província e cidade por nome. Escolha país, região brasileira, estado, cidade ou raio entre 1 e 500 km. Na região brasileira, cada estado gera uma consulta por segmento. O limite de 20/40/60 vale por segmento e área consultada; não garante cobertura completa.
- Paginação e deduplicação pelo Place ID. Cada busca possui exclusão mútua no servidor, limite de chamadas e cursor persistente. Após iniciar, o Worker pode continuar por até 23 segundos com `waitUntil`; esse período é limitado pela hospedagem. A aba aberta continua o processamento e uma próxima visita retoma buscas longas. Não há fila externa ou agendador permanente.
- Detalhes de empresas são exibidos ao vivo em memória do navegador. São persistidos apenas Place IDs, os termos/cidade que você digitou, as etapas/anotações próprias e contatos encontrados independentemente em sites públicos. Nomes, avaliações e telefones da API não são guardados no banco.
- Instagram, Facebook, LinkedIn, e-mail e WhatsApp aparecem quando existem links públicos no site. Um número de telefone do Google não confirma WhatsApp; o app distingue “Abrir WhatsApp” de “Tentar WhatsApp”.
- O enriquecimento ocorre automaticamente nas empresas visíveis, com duas verificações simultâneas, ou por clique em Atualizar contatos. Links encontrados recebem a cor do canal. WhatsApp por telefone fica verde com contorno tracejado e indicação de tentativa; um link explícito no site recebe confirmação. Verificações são reaproveitadas por uma hora para evitar repetição; uma atualização manual ignora esse intervalo. Sites bloqueados ou contatos publicados como imagem podem exigir conferência manual.
- Mensagens por segmento, primeiro contato, sem site e retorno; variáveis `{nome}`, `{cidade}`, `{bairro}`, `{categoria}`. Você revisa e envia no WhatsApp; o sistema não dispara mensagens sozinho.
- Funil por arrastar e soltar no desktop e por botões na ficha em dispositivos móveis; notas persistentes; exportação CSV do CRM e contatos obtidos nos sites.
- O CSV não exporta conteúdo licenciado do Google Maps. A API pagina registros e buscas, sem o antigo corte de 2.000 leads/100 buscas. O navegador monta a base própria a partir das páginas e busca detalhes do Google somente para cartões visíveis. O funil exibe inicialmente até 24 cartões por etapa, com Carregar mais.
- As métricas de contatos confirmados crescem conforme as fichas são enriquecidas. Abrir dados de empresas novamente pode fazer chamadas adicionais à sua API.

## Desenvolvimento e validação

```sh
npm test
npm run build
npm run validate
```

`src/` contém interface e API. `scripts/assemble.mjs` monta o Worker em `worker/index.js`. O build gera `dist/server/index.js` e o manifesto de hospedagem com migrações D1. `drizzle/` contém migrações incrementais do banco; a atualização geográfica preserva os registros existentes. O adaptador Node usa SQLite nativo.

O ambiente de produção requer `SETTINGS_ENCRYPTION_KEY` (32 bytes aleatórios em Base64) como segredo do servidor. Esse segredo foi configurado na versão hospedada. Não reutilize a configuração `LOCAL_MODE` em um servidor público. Para outra hospedagem, implemente autenticação antes de expor o adaptador Node.

Testes automatizados usam respostas simuladas do provedor. Uma busca real com a sua chave precisa ser feita após a configuração; nenhuma busca autenticada foi feita em seu nome durante a criação.

O raio usa uma caixa geográfica na consulta e uma segunda filtragem por distância esférica. O centro é localizado pela API do Google a partir da cidade/estado informados; apenas seu Place ID é persistido, e as coordenadas são consultadas novamente ao retomar/paginar. O centro de um estado é aproximado. Estados e cidades vizinhos dentro do raio podem aparecer, respeitando o país selecionado.

## Mensagens e ficha da empresa

As abordagens personalizadas combinam os dados atuais da empresa: nome, segmento, cidade, avaliações disponíveis, presença de um site próprio ou perfil social e serviços identificados em títulos do site público. Há variações de primeiro contato, versão curta, retomada e outra abordagem. O app mostra os sinais considerados e permite editar o texto antes de abrir o WhatsApp. A composição ocorre no app com regras de texto e dados consultados; não requer uma nova chave de serviço de geração de texto e não garante aumento de vendas.

O perfil de uma rede social não é apresentado como site próprio. A ausência de um link nos dados consultados não confirma que a empresa não possua site. Informações ausentes não são inventadas para completar a mensagem. As edições da mensagem ficam em memória durante a sessão; anotações são salvas no banco pelo botão Salvar.

A ficha separa Visão geral, Mensagem e Anotações. O catálogo da busca filtra categorias por nome e setor, com até cinco selecionadas, e aceita uma categoria digitada. Países, estados e demais listas possuem busca sem acentos, navegação por teclado e tamanho limitado.

## Localidades internacionais e mensagens bilíngues

O catálogo local contém 4.963 estados/províncias e 148.038 registros de cidades do snapshot `country-state-city@3.2.1`, normalizados em `data/world-localities.json`. A busca de localidades usa país, estado e parte do nome da cidade, com resposta limitada e indicação de mais resultados. Essa base não garante cobertura exaustiva ou a nomenclatura administrativa mais recente. Cidades ausentes podem ser digitadas manualmente. Créditos e licenças estão em `data/licenses/`. Não é necessária uma chave adicional para consultar as listas.

O idioma sugerido vem dos idiomas cadastrados para o país em `countries-list@3.4.1`. Países com vários idiomas exibem alternativas; o usuário pode escolher outro idioma. Português, inglês, espanhol, italiano, francês e alemão têm frases integradas e pareadas, preservando empresa, cidade, avaliação e o propósito da mensagem em uma versão portuguesa correspondente. A versão em português permanece separada da mensagem que será copiada ou aberta no WhatsApp.

Outros idiomas e textos personalizados exigem preenchimento e revisão manual da versão em português. Mensagens não são enviadas a tradutores externos. Ao editar um texto estrangeiro, confira o português e clique em Confirmar versão em português. O app mantém a cópia e a abertura no WhatsApp bloqueadas até essa confirmação.

## Apresentação e acesso do Prospecta

- `/`: apresentação do produto, com abas de recursos, exemplos identificados, tema claro/escuro e dúvidas.
- `/login` (ou `/entrar`): e-mail e senha do Prospecta; no primeiro acesso, a conta já autorizada define a própria senha.
- `/painel`: CRM protegido pela sessão adicional. Links antigos `/#leads`, `/#nova` e semelhantes são redirecionados para o painel.
- A política privada de Sites continua ativa. A apresentação também exige o acesso autorizado da hospedagem; nenhuma mudança de público foi feita.
- A migração `0002_workspace_access.sql` cria apenas tabelas de acesso, sessões e tentativas; mantém os registros anteriores do CRM e a chave configurada.
- A senha é derivada com PBKDF2-SHA256, sal aleatório e HMAC com o segredo já existente `SETTINGS_ENCRYPTION_KEY` como pepper. O limite de 100.000 iterações do runtime Cloudflare é considerado; trata-se de uma proteção adicional à identidade e à restrição de acesso de Sites, não de uma substituição de autenticação independente.
- Cookies de produção `__Host-prospecta` são Secure, HttpOnly, SameSite=Strict, limitados a 8 horas; o servidor guarda apenas o hash do token aleatório e vincula a sessão à identidade da hospedagem. O modo local usa `prospecta-local` apenas para desenvolvimento.
- Após 8 tentativas de validação em 15 minutos, novas tentativas ficam temporariamente bloqueadas. O contador fica no banco, independente do processo Worker.
- Sair revoga a sessão no servidor. Alterar a senha em Configurações exige a senha atual e encerra todas as sessões anteriores. Não há cadastro público ou recuperação por e-mail configurada.
- `npm run build && npm test && npm run validate` verifica também a proteção das rotas reais do Worker, bloqueio de tentativas, cookies, alteração de senha, revogação e isolamento da identidade.

## Produtividade e recuperação

- Retornos com data/hora, próximo passo, pessoa de contato, etiquetas e prioridade manual. Listas para hoje, atrasados e próximos dias.
- Pontuação de prioridade com critérios visíveis, sem previsão de vendas. Possíveis contatos em comum por telefone/domínio são alertados sem juntar empresas automaticamente.
- Não contatar bloqueia a abertura de mensagens pelo app; o histórico registra abertura do WhatsApp, não envio ou recebimento.
- Buscas salvas ficam no banco e não executam consultas ao serem carregadas. Filtros da listagem ficam como preferência no navegador.
- Operações em lote de até 200 empresas para etapas e etiquetas.
- Lixeira recuperável mantém os registros e atividades, sem exclusão definitiva pela interface.
- Histórico individual paginado, independente das atividades recentes do painel.
- Backup JSON paginado inclui leads (inclusive lixeira), modelos, retornos, etiquetas, contatos dos sites, buscas salvas, histórico de buscas, vínculos e atividades. Exclui credenciais e conteúdo licenciado do Google. A restauração adiciona apenas registros ausentes, sem sobrescrever trabalho atual; buscas importadas não são iniciadas automaticamente. Arquivos de até 30 MB são enviados em lotes.
- Consumo por tipo de consulta nos últimos 30 dias em UTC. Conta tentativas de chamadas, inclusive falhas, a partir da atualização; não calcula preços nem substitui o faturamento do Google. O limite de cada busca cobre apenas as chamadas relacionadas à busca, não todas as consultas de detalhes feitas pelo app.
- Código de recuperação de uso único pode ser gerado em Configurações e usado em Esqueci minha senha. A identidade privada da hospedagem continua obrigatória; envio por e-mail não está conectado.
- Migrações 0003 e 0004 são aditivas e preservam registros e a chave de API existente.

## Proteção contra limite de detalhes do Google

Consultas GetPlace têm uma exclusão mútua persistente entre abas e uma pausa mínima entre chamadas. Ao receber HTTP 429, o servidor grava uma pausa compartilhada, respeita Retry-After/RetryInfo e aumenta o intervalo para falhas consecutivas. A pausa é carregada no bootstrap e não é removida ao atualizar a página. Cotas diárias ou zeradas identificadas no erro exigem revisão e não disparam retomada automática. A interface mantém os dados já recebidos e diferencia espera de erro permanente. A consulta de sites reutiliza o URL público já carregado para evitar um segundo GetPlace; as validações de rede pública permanecem ativas. O controle reduz chamadas, mas não altera nem aumenta a cota contratada no Google Cloud.


### Geoapify Free

Em Configurações, use o cartão Geoapify Free para testar e salvar a chave. O servidor armazena a chave com a mesma criptografia das conexões existentes, sem devolvê-la ao navegador. A fonte padrão muda para Geoapify após a conexão e cada busca guarda seu próprio provedor. A seleção Google continua explícita e pode ter cobrança; não há fallback automático.

Cada consulta usa geocoding, Places com páginas de até 20 resultados ou Place Details apenas com `features=details`. O app reserva conservadoramente 1 crédito por tentativa, inclusive consultas malsucedidas, e impede mais de 3.000 créditos em uma janela móvel de 24h. Essa contagem não inclui outros apps/projetos da mesma conta. O limite do provedor prevalece e respostas 429 interrompem buscas. Apagar o histórico não redefine esse consumo.

Os dados Geoapify são identificados por `geoapify:`, separados dos IDs Google, e podem ser reaproveitados no banco e no backup, com atribuição Geoapify/OpenStreetMap. Os dados licenciados do Google continuam fora do armazenamento de detalhes. Categorias indisponíveis na fonte gratuita são ocultadas no seletor e rejeitadas no servidor. Barbearias e salões usam a categoria mais ampla de cabeleireiros; a cobertura e os contatos dependem dos dados disponíveis. WhatsApp só é confirmado por um link público, nunca apenas por existir telefone.

Documentação: https://apidocs.geoapify.com/docs/places/ · https://apidocs.geoapify.com/docs/place-details/ · https://apidocs.geoapify.com/docs/geocoding/ · https://www.geoapify.com/pricing-details/


### Vitra Leads: cadastro e usuários

A publicação usa MULTIUSER_ENABLED=true. O cadastro público cria somente contas pendentes. O administrador principal é migrado de workspace_access, preservando senha, código, sessão atual e a base original. As rotas /api/admin exigem sessão ativa com papel admin. Cada usuário aprovado recebe tabelas de CRM próprias, com prefixo UUID validado no servidor; nenhuma chave de fonte é herdada do proprietário. Novas migrações de schema de CRM devem atualizar também os workspaces individuais existentes.

O administrador aprova, recusa ou suspende em /painel#usuarios. A suspensão revoga sessões, e todo acesso ao painel verifica o status atual. /painel#perfil reúne perfil e preferências; /painel#sessoes lista sessões reais e permite revogar as demais. O histórico é limitado aos 50 acessos mais recentes por tela. A recuperação exige o código individual previamente gerado; não há recuperação automática por e-mail nesta versão.

Resend é configurado somente pelo administrador em Usuários e acessos: chave com permissão de envio e remetente verificado. O teste envia para vitrabr.dev@gmail.com, e só salva a configuração após aceitação do serviço. A chave fica criptografada; nome e e-mail do novo usuário entram em app_mail, nunca sua senha. Sem configuração ou em falha, o aviso fica pendente e pode ser reenviado pelo administrador. Aceitação pelo serviço não garante entrega na caixa de entrada.

Para desenvolvimento local, configure MULTIUSER_ENABLED=true em .env e prepare uma conta administrativa em workspace_access usando fixtures de teste. Nenhuma credencial ou usuário de teste faz parte da publicação.
