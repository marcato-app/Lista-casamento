# Progresso do Lista de Casamento

> Este arquivo é mantido pela Claude. Toda vez que terminarmos uma etapa importante, ele é atualizado. Quando você disser "podemos continuar de onde paramos" numa sessão nova, este arquivo deve ser lido primeiro.

Última atualização: 2026-08-12 (MVP construído e backend de produção já configurado — falta só testar o app de ponta a ponta, que exige um computador)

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

## 🚧 Só falta isto — e precisa de computador

1. **Recriar o `.env` local** (não vai pro git) na raiz do projeto, na máquina onde for rodar:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://ovtxcfbubbosvjwhgrtn.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_w86CLNbyiK9e7Y6R_t09fQ_OMTNfKWK
   ```
2. **`git clone` + `npm install` + `npx expo start`** (ou `--web`) e testar de ponta a ponta pela primeira vez: cadastro do casal → onboarding → adicionar presente → abrir o link público `/c/<slug>` → presentear com um Pix de valor baixo de verdade → confirmar que aparece no Painel → registrar um repasse.
3. Ícones/splash ainda são placeholders de cor sólida (`#A33C54`) — trocar por arte de verdade antes de gerar build pra loja.
4. Decidir domínio/deploy (Netlify, como o Marcato?) — `netlify.toml` já está no repo apontando pra `npx expo export -p web`, mas o site ainda não foi conectado a nada.

## 📋 Próximos passos sugeridos (ordem)
1. Testar o fluxo ponta a ponta num computador (`npx expo start --web` ou Expo Go), incluindo um Pix de R$ 1 de verdade.
2. Deploy do site (Netlify, conectado ao repo `marcato-app/lista-casamento`, igual ao Marcato).
3. Ajustar a taxa padrão (`casais.taxa_percentual`, hoje 7%) se quiser outro número.
4. Considerar recuperação de senha do casal (cortado do MVP de propósito).
