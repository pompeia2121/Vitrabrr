# Verificação da versão para Vercel

- Projeto inspecionado: `vitra-br`, da conta Vercel conectada.
- Deploy de teste: `dpl_wJLguasMc9ZVrj7TjRosnSji72fi`.
- URL: https://vitra-79xqgtuek-srdenerofc-1001s-projects.vercel.app
- Resultado observado na Vercel: **READY**. Build de funções concluído; não usou Docker/Buildah.
- Instalação remota das dependências: `npm ci`, sem vulnerabilidades reportadas nessa execução.
- Rotas remotas `/` e `/login`: HTTP 200, com a apresentação e a tela de login corretas.
- Rota `/api/auth/status`: HTTP 503 com `CONFIGURATION_REQUIRED`, indicando as variáveis Turso ainda ausentes. Isso é um bloqueio de configuração real, não um login já funcional.
- 108 testes automatizados aprovados. Os testes do adaptador usam o driver libSQL real com banco de teste local, incluindo persistência, transações, migrações concorrentes e duas contas isoladas. Ainda não foi possível executar esses fluxos contra um Turso da conta do usuário.

## Falta para vocês dois usarem

Conectar o banco Turso ao projeto e definir `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` e `VITRA_ADMIN_PASSWORD` em Production. A chave `SETTINGS_ENCRYPTION_KEY`, o nome e o e-mail administrativos já foram preparados em Production; preserve a chave existente. Depois, fazer um novo deploy de produção e testar o login com a conta criada. O amigo se cadastra e aguarda aprovação no painel.

A URL acima é de teste e mantém a proteção de deploy da Vercel. O site não foi promovido para produção com um banco ausente. Atualize também os arquivos do repositório GitHub conectado (`pompeia2121/vitraBr`) com esta raiz completa antes do próximo deploy por Git; o código antigo não contém estas correções.

## Tradução

O envio de textos a um tradutor externo foi removido após bloqueio da revisão automática. Os seis idiomas integrados mantêm a versão portuguesa. Textos estrangeiros personalizados exigem que você preencha/revise e confirme o português; a abertura no WhatsApp permanece bloqueada até a confirmação.

As chaves de busca e o envio Resend não estão conectados por este ZIP. A busca real de empresas e a entrega de e-mail precisam das chaves do usuário.
