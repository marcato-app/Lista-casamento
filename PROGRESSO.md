# Progresso do Lista de Casamento

> Este arquivo é mantido pela Claude. Toda vez que terminarmos uma etapa importante, ele é atualizado. Quando você disser "podemos continuar de onde paramos" numa sessão nova, este arquivo deve ser lido primeiro.

Última atualização: 2026-08-12 (2ª rodada de funcionalidades: site do casamento com contagem regressiva, galeria de fotos com moderação, cartão de agradecimento — falta rodar 5 migrations novas ao todo e testar de ponta a ponta)

## Contexto do produto

Ideia: rede social + registro pra "fanáticos de carro" foi cogitada primeiro, mas decidimos começar por um app mais rápido de monetizar — **lista de casamento com cotas via Pix** (convidado presenteia, plataforma retém uma taxa). Mercado Pago é a mesma conta usada pelo Marcato (o negócio principal); Supabase é um projeto **separado**, pra manter dados/dinheiro isolados dos outros produtos.

## ✅ Construído nesta sessão (código pronto, não testado ao vivo ainda)

- **Estrutura do projeto**: Expo (React Native + Web), mesma convenção do Marcato (`App.js` na raiz, `screens/`, `lib/`, `theme/`, `supabase/migrations`, `supabase/functions`). `package.json` enxuto (sem as libs que o Marcato usa e este app não precisa, tipo zxing/tesseract/fontes do PDV).
- **Schema do banco** (`supabase/migrations/0001_init.sql`): tabelas `casais`, `presentes`, `pagamentos`, `repasses`; view pública `presentes_publico` (soma de pagamentos aprovados por presente, sem expor dado de convidado); RLS por dono (`auth_user_id`) em tudo, leitura pública só em `casais`/`presentes`/`presentes_publico`. **Pagamentos não tem policy de insert/update pra anon/authenticated de propósito** — toda escrita ali passa pela Edge Function com service role, pra ninguém conseguir gravar um "pagamento aprovado" falso direto no banco.
- **Autenticação do casal**: `theme/AuthContext.js` (login/cadastro simples, sem recuperação de senha ainda) + `screens/AuthScreen.js`.
- **Onboarding/edição do casal**: `screens/OnboardingScreen.js` — nome do casal, slug (gerado automático do nome, editável), data do casamento, mensagem, foto de capa (upload pro bucket Storage `capas`, que **precisa ser criado manualmente no Supabase** antes de funcionar — não dá pra criar bucket via SQL). Mesma tela serve pra criar (primeira vez) e editar (aba Perfil).
- **Lista de presentes** (`screens/ListaScreen.js`): CRUD do dono — nome, descrição, valor, foto opcional, tipo (`item` de valor fixo ou `cota_livre` tipo vaquinha), mostra quanto já foi arrecadado por item (via `presentes_publico`).
- **Painel do casal** (`screens/PainelScreen.js`): KPIs (arrecadado bruto, taxa da plataforma, saldo a repassar), lista de quem presenteou (nome + mensagem + valor), botão "Registrar repasse feito pro casal" (grava em `repasses` — o repasse em si, via Pix da conta da plataforma pro casal, é manual, feito fora do app).
- **Página pública do convidado** (`screens/PublicListaScreen.js`), sem login: capa, nome do casal, mensagem, lista de presentes com o quanto falta (`item` fica marcado "Presenteado 🎁" quando atinge o valor; `cota_livre` mostra quanto já foi arrecadado e continua aberta). Fluxo de presentear: nome do convidado + recado opcional + valor (fixo pra `item`, editável pra `cota_livre`) → gera Pix (QR code + código copia-e-cola) → faz polling a cada 4s reconsultando o status de verdade no Mercado Pago (não só esperando o webhook) → tela de confirmação.
- **Roteamento** (`App.js`): detecta `/c/<slug>` na URL (web) e mostra a página pública direto, sem exigir login — mesmo mecanismo do `/loja/<slug>` do Marcato. Fora desse path: fluxo autenticado normal (Auth → Onboarding se não tem casal ainda → tabs Lista/Painel/Perfil, tab bar simples embaixo, sem lib de navegação externa).
- **Edge Functions** (Mercado Pago, produto Payments API com `payment_method_id: "pix"`, não é Preapproval como a assinatura do Marcato — aqui é pagamento avulso, não recorrente):
  - `criar-pagamento-pix`: valida presente, calcula taxa (`casais.taxa_percentual`, 7% default) e valor líquido, grava a linha em `pagamentos` **antes** de chamar o Mercado Pago (pra ter um id pra usar como `external_reference`), cria o pagamento Pix, devolve QR code (base64) + código copia-e-cola. Convidado não informa e-mail — a function gera um e-mail fictício (`nome.timestamp@convidados.listacasamento.app`) só pra satisfazer o formato exigido pela API do Mercado Pago.
  - `consultar-pagamento`: recebe o id da nossa linha em `pagamentos` (não o id do Mercado Pago, esse fica só no servidor), reconsulta a API do MP de verdade e atualiza o status — é o que a tela do convidado chama a cada 4s enquanto espera.
  - `webhook-mercadopago`: recebe a notificação do MP, reconsulta o pagamento pra confirmar (nunca confia no corpo do webhook), acha a linha certa via `external_reference` e atualiza o status.
- **Ícones/splash**: placeholders sólidos gerados por script (`/tmp/.../gen_png.py`, sem PIL disponível no ambiente) na cor de marca provisória (`#A33C54`, vinho/rosé) — **precisa virar arte de verdade** antes de qualquer build de loja.

## ✅ Backend de produção configurado nesta sessão (pelo celular, sem PC, direto nos painéis)

Feito na sessão de 2026-08-12, projeto Supabase `Lista-de-presentes` (ref `ovtxcfbubbosvjwhgrtn`):

1. **Migration `0001_init.sql` rodada** no SQL Editor — as 4 tabelas (`casais`, `presentes`, `pagamentos`, `repasses`) e a view `presentes_publico` confirmadas no Table Editor. (O Advisor apontou "Security Definer View" na `presentes_publico` — **esperado, não é bug**: é de propósito, pra ela conseguir somar pagamentos aprovados sem dar acesso direto à tabela `pagamentos`, que tem RLS restrito ao dono.)
2. **Bucket `capas` criado** no Storage, marcado como público.
3. **As 3 Edge Functions publicadas** — não via CLI (a sandbox onde a Claude roda tem a rede bloqueada pra fora da allowlist de pacotes, não alcança `*.supabase.co` nem `api.supabase.com`, então nem consegue rodar `supabase login`/`deploy`/verificar nada por API). Publicadas manualmente pelo usuário no painel do Supabase (`Edge Functions → Create new function`, colando o código de cada uma no editor web, sem precisar de terminal): `criar-pagamento-pix`, `consultar-pagamento`, `webhook-mercadopago`.
4. **Aplicação criada no Mercado Pago** (mesma conta do Marcato, aplicação **separada** — nome de aplicação é único pra plataforma inteira do Mercado Pago, não só pra conta, então "Lista de Casamento" sozinho colidiu com o de outra pessoa; resolvido com um nome mais específico). Tipo de integração: **Checkout Transparente** (é o que bate com o código, que chama a API de Pagamentos direto e monta o QR code na nossa própria tela).
5. **Secret `MERCADOPAGO_ACCESS_TOKEN` configurado** em `Edge Functions → Secrets`, com o Access Token de produção dessa aplicação nova.
6. **Webhook cadastrado** no painel do Mercado Pago apontando pra `https://ovtxcfbubbosvjwhgrtn.supabase.co/functions/v1/webhook-mercadopago`, evento **Pagamentos (legacy)** — não "Order (Mercado Pago)", que é um formato novo de payload que o código não trata (o código usa a API de Pagamentos clássica, `/v1/payments`).
7. **Build web validado** ainda na sessão anterior (`npx expo export -p web`, sem erros) — então não tem garantia zero de bug, mas passou por uma checagem básica de sintaxe/import.

## 🐛 Bug corrigido: tela em branco no primeiro teste

Testando pela primeira vez (via GitHub Codespaces, sem PC), o app abria em branco com
`Uncaught TypeError: (0, _expo.createPermissionHook) is not a function` no console.
Causa: `expo-image-picker` estava no `package.json` sem versão travada (`"*"`), então o
`npm install` puxava a versão mais recente do pacote, incompatível com o Expo SDK 54
instalado. Corrigido travando `expo-image-picker` (`~17.0.11`), `expo-status-bar`
(`~3.0.9`) e `expo-clipboard` (`~8.0.8`) nas versões que o `bundledNativeModules.json`
do SDK 54 espera — mesmo tipo de problema que já tinha sido corrigido antes pro
`react-native`/`react` no scaffold inicial. **Lição**: nunca deixar dependência Expo
sem versão travada; sempre conferir contra `node_modules/expo/bundledNativeModules.json`
antes de adicionar uma.

## ✅ Rodada de polimento (a pedido do usuário: "tá muito cru")

- **Data do casamento**: campo era texto livre `AAAA-MM-DD`, sem validação — dava erro
  direto do Postgres se digitado errado. Agora tem máscara `DD/MM/AAAA` (`lib/data.js`:
  `aplicarMascaraData`, `dataBrParaIso`, `dataIsoParaBr`, `dataIsoPorExtenso`), valida
  antes de salvar (dia existe no mês, etc.) e mostra por extenso ("12 de dezembro de
  2026") na página pública.
- **Fontes de verdade**: Playfair Display (serifada, títulos/nome do casal) + Inter
  (corpo/interface), carregadas via `@expo-google-fonts` e `useFonts` em `App.js` (tela
  de loading até carregar). Tokens em `theme/estilos.js` (`FONTES`, `FONTE_DISPLAY`),
  aplicados nos títulos de todas as telas e na página pública do convidado.
- **Cor de marca por casal**: `OnboardingScreen.js` ganhou um seletor de 7 cores
  (vinho/verde-sálvia/azul/terracota/dourado/lilás/preto — grava em `casais.cor_primaria`,
  coluna que já existia no schema mas não tinha UI). A página pública (`PublicListaScreen.js`)
  usa essa cor como destaque (botões, preço, etc.) em vez da cor fixa do app — helper
  `clarearCor()` em `theme/estilos.js` gera a variante clara automaticamente a partir
  do tom escolhido.
- **Recuperação de senha**: `theme/AuthContext.js` ganhou `resetPassword`/`atualizarSenha`/
  `recuperandoSenha` (mesmo padrão do Marcato — trata o link de recovery via
  `expo-linking`, funciona igual no app e na web via hash da URL). Tela nova
  `screens/ResetPasswordScreen.js`, link "Esqueci minha senha" em `AuthScreen.js`.
- **RSVP (confirmar presença)**: migration `0002_rsvp.sql` (tabela `confirmacoes`:
  nome, vai/não vai, quantidade de pessoas, recado — RLS com insert público e select
  só do dono, mesmo padrão de `pagamentos`). Cartão novo na página pública
  (`SecaoRSVP` dentro de `PublicListaScreen.js`) antes da lista de presentes.
  `PainelScreen.js` ganhou KPIs (pessoas confirmadas, quantos avisaram que não vão) e
  lista de quem respondeu.
- **RLS do Storage** (achado ao testar upload de foto pela primeira vez): bucket
  "público" só libera **leitura**, upload continuava bloqueado por RLS
  (`new row violates row-level security policy`). Migration `0003_storage_policies.sql`
  libera INSERT/UPDATE em `storage.objects` pro bucket `capas`, só pra usuário autenticado.
- Build web validado de novo depois de tudo isso (`npx expo export -p web`, sem erros).

## ✅ 2ª rodada de funcionalidades (a pedido do usuário: "adicionar várias funções que tem no mercado")

- **Site do casamento**: novos campos em `casais` (`historia`, `local_cerimonia`,
  `horario_cerimonia`, `local_festa`, `horario_festa` — migration `0004`), preenchidos
  no Onboarding. Página pública ganhou: contagem regressiva ("Faltam X dias", calculada
  a partir de `data_casamento` — `lib/data.js`: `diasParaData`), seção "Nossa história",
  e cards de Cerimônia/Festa com endereço + horário + link "Ver no mapa" (abre o Google
  Maps com o endereço, mesmo padrão que o Marcato usa).
- **Galeria de fotos dos convidados**: migration `0005_galeria.sql` — tabela
  `fotos_convidados` (nome, foto, `aprovada` boolean, default `false`) + policy de
  Storage liberando upload **anônimo** no bucket `capas`, mas só dentro da pasta
  `convidados/` (upload do dono da lista continua exigindo login, isso é só pra
  convidado sem conta conseguir subir foto). Convidado sobe direto na página pública
  (`SecaoGaleria` em `PublicListaScreen.js`) — fica pendente até o casal aprovar.
  `PainelScreen.js` ganhou grade de moderação (Aprovar/Remover por foto).
- **Cartão de agradecimento**: migration `0006_agradecimento.sql` — coluna
  `agradecido` em `pagamentos` + policy de update pro dono (não existia nenhuma antes,
  as escritas normais são só via Edge Function/service role). No Painel, cada
  presenteador tem um botão "Agradecer"/"Agradecido ✓", e um contador ("N pra
  agradecer") ao lado do título da lista.
- Build web validado de novo (`npx expo export -p web`, sem erros) depois de tudo isso.

## 🚧 Só falta isto — e precisa de computador

1. **Rodar as migrations novas** no SQL Editor do Supabase, **nesta ordem**:
   `0002_rsvp.sql` → `0003_storage_policies.sql` → `0004_detalhes_casamento.sql` →
   `0005_galeria.sql` → `0006_agradecimento.sql` (a `0001` já foi rodada numa sessão
   anterior). A ordem importa pouco entre `0002`-`0006` já que não dependem umas das
   outras, mas seguir a numeração evita confusão.
2. **Recriar o `.env` local** (não vai pro git) na raiz do projeto, na máquina onde for rodar:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://ovtxcfbubbosvjwhgrtn.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_w86CLNbyiK9e7Y6R_t09fQ_OMTNfKWK
   ```
3. **`git pull` + `npm install` + `npx expo start`** (ou `--web`) e testar de ponta a ponta
   pela primeira vez: cadastro do casal → onboarding (com data, cor, foto, história,
   cerimônia/festa) → adicionar presente → abrir o link público `/c/<slug>` → conferir
   contagem regressiva → confirmar presença (RSVP) → subir uma foto na galeria → aprovar
   ela no Painel → presentear com um Pix de valor baixo de verdade → confirmar que
   aparece no Painel → marcar como agradecido → registrar um repasse.
4. Ícones/splash ainda são placeholders de cor sólida (`#A33C54`) — trocar por arte de verdade antes de gerar build pra loja.
5. Decidir domínio/deploy (Netlify, como o Marcato?) — `netlify.toml` já está no repo apontando pra `npx expo export -p web`, mas o site ainda não foi conectado a nada.

## 📋 Próximos passos sugeridos (ordem)
1. Rodar as migrations `0002` a `0006` pendentes.
2. Testar o fluxo ponta a ponta num computador (`npx expo start --web` ou Expo Go), incluindo um Pix de R$ 1 de verdade, RSVP e upload de foto.
3. Deploy do site (Netlify, conectado ao repo `marcato-app/lista-casamento`, igual ao Marcato).
4. Ajustar a taxa padrão (`casais.taxa_percentual`, hoje 7%) se quiser outro número.
4. Considerar recuperação de senha do casal (cortado do MVP de propósito).
