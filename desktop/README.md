# Vitra Leads para Windows

Instalador por usuário para Windows 10/11 x64. Inclui o Node.js 24.24.0 oficial, o aplicativo completo e um iniciador nativo Win32. Exibe a interface em uma janela de aplicativo do Edge (ou Chrome), em perfil separado. Não depende de hospedagem, conta ou sessão do ChatGPT.

No primeiro uso, a pessoa cria seu administrador local. A base começa vazia; o backup JSON do painel web pode ser importado nas configurações. Credenciais e bancos do site nunca entram no instalador. Busca de empresas e envio de e-mail continuam dependendo de internet, provedor e chaves próprias.

Dados: `%LOCALAPPDATA%\VitraLeads\data\vitra-leads.sqlite`. A chave local de proteção das credenciais fica na mesma pasta, em `encryption-key`; preserve ambos ao fazer backup completo. O programa instala em `%LOCALAPPDATA%\Programs\Vitra Leads`. Atualizar ou desinstalar preserva os dados.

O servidor só aceita conexões em 127.0.0.1, valida Host e Origin, e usa uma porta aleatória. O controle de encerramento usa um token próprio da instância. A janela envia um sinal periódico; sem atividade por três minutos o serviço é encerrado. Logs não incluem credenciais. Os dados seguem protegidos pela conta do Windows e pelo login local do aplicativo.

## Build no Linux

Preparar `VITRA_WINDOWS_BUILD/vendor` com `node-v24.24.0-win-x64.zip`, `node.exe` e `LICENSE` extraídos do ZIP oficial em `https://nodejs.org/dist/v24.24.0/`. O script verifica o SHA-256 oficial do arquivo ZIP.

Em `VITRA_WINDOWS_BUILD/deps/root/usr`, disponibilizar MinGW x64 GCC POSIX, windres, bibliotecas e NSIS. Depois executar:

```sh
npm run build
npm test
VITRA_WINDOWS_BUILD=/caminho/build node desktop/build.mjs
```

O resultado é `Instalar-Vitra-Leads-Windows.exe`. Nenhuma assinatura Authenticode está incluída; uma distribuição pública deve receber assinatura do editor. O teste de integração cobre inicialização real do servidor, criação da conta, isolamento local e persistência após reinício. Validar também instalação, janela, atualização e desinstalação em um Windows real antes de uma distribuição ampla.
