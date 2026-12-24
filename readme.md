# 👼 Multi Angels Pro

Painel web para acompanhar várias transmissões da Twitch em uma única tela, assistir a VODs e clips e organizar canais.

## Funcionalidades

- Acompanhe vários canais ao mesmo tempo, com layouts de 1, 2, 3, 4, 6 ou 9 streams.
- Consulte o status ao vivo, o título e o número de espectadores; os dados são atualizados automaticamente.
- Abra o chat da Twitch para um dos canais adicionados.
- Marque canais como favoritos e receba notificações quando começarem a transmitir.
- Organize canais em grupos que podem ser carregados ou removidos.
- Pesquise e reproduza VODs e clips da Twitch.
- Compartilhe ou importe uma URL com canais e layout.
- Escolha entre os temas disponíveis e mantenha canais, favoritos e preferências salvos no navegador.
- Instale o app como PWA; o service worker mantém recursos em cache para oferecer suporte offline limitado.

## Configuração da API da Twitch

A aplicação usa um endpoint serverless (`/api/helix`) como proxy para a API Helix da Twitch. Configure estas variáveis de ambiente no serviço de hospedagem:

- `TWITCH_CLIENT_ID`
- `TWITCH_CLIENT_SECRET`

Crie uma aplicação no [Twitch Developer Console](https://dev.twitch.tv/console) para obter as credenciais. O segredo é usado apenas no servidor; não o coloque no código do navegador nem em arquivos versionados.

O proxy solicita tokens de aplicação no servidor, renova o token se a Twitch responder com erro de autenticação e consulta streams, usuários, vídeos e clips. Respostas bem-sucedidas usam cache no servidor; os tempos variam conforme o recurso.

### Netlify

O repositório inclui `netlify.toml` e a função em `netlify/functions/helix.mjs`, configurada para responder em `/api/helix`. Conecte o repositório ao Netlify, defina as duas variáveis de ambiente nas configurações do site e faça o deploy.

### Vercel

O arquivo `api/helix.js` fornece o endpoint `/api/helix`. Importe o repositório na Vercel, configure as mesmas variáveis de ambiente e faça o deploy.

## Arquivos principais

```text
.
├── index.html                 # Interface e estrutura principal do app
├── engine.js                  # Interações, players, chat, VODs e clips
├── api/helix.js               # Proxy serverless da Twitch
├── netlify/functions/helix.mjs # Adaptador da função para Netlify
├── netlify.toml               # Configuração de build e funções do Netlify
├── manifest.json              # Metadados da PWA
└── sw.js                      # Cache offline e clique em notificações
```
