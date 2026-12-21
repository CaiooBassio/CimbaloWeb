# Címbalo Web

Versão para navegador do Címbalo, desenvolvida com React Native Web e Expo. O site usa o mesmo Supabase do app Android para autenticação, repertório, integrantes, convites e escalas. As letras e cifras em PDF podem ser baixadas no navegador.

## Executar localmente

1. Instale as dependências com `npm ci`.
2. Copie `.env.example` para `.env` e preencha a URL do projeto Supabase e sua chave pública Publishable. Nunca utilize uma chave Secret ou service_role no frontend.
3. Execute `npm run web:build` para gerar a versão estática em `dist/`.
4. Execute `npm run web:serve` para abrir a prévia local.

Também é possível usar `npx expo start --web` durante o desenvolvimento.

## Publicar no Cloudflare Workers

A configuração `wrangler.jsonc` aponta para os arquivos estáticos em `dist/`.

- Ao conectar este repositório em Workers Builds, configure as variáveis de build `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` com os valores públicos do projeto.
- Comando de build: `npm run web:build`.
- Comando de publicação: `npx wrangler deploy`.

Para publicação local, execute `npx wrangler login`, `npm run web:build` e `npm run web:deploy`.

No iPhone, abra o endereço HTTPS no Safari e use Compartilhar → Adicionar à Tela de Início.

## Banco de dados

O Címbalo Web usa o esquema Supabase já configurado para o app. Quando necessário, aplique os scripts em `supabase/manual/` na ordem de implantação do projeto: edição de nome, perfis, convites numéricos e horário das escalas. Os arquivos em `supabase/migrations/` são o histórico anterior à configuração manual.

## Validação

```sh
npm run check
npm run web:build
```
