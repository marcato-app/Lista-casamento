# Progresso do Lista de Casamento

> Este arquivo é mantido pela Claude. Toda vez que terminarmos uma etapa importante, ele é atualizado. Quando você disser "podemos continuar de onde paramos" numa sessão nova, este arquivo deve ser lido primeiro.

Última atualização: 2026-08-12 (MVP inicial construído — código pronto, nada rodado em produção ainda)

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

## 🚧 Nada disso foi rodado/testado ainda — pendências antes de usar de verdade

1. **Rodar a migration** `0001_init.sql` no SQL Editor do Supabase (projeto novo, separado do Marcato).
2. **Criar o bucket público `capas`** no Supabase Storage (upload de foto de capa/presente não funciona sem isso).
3. **Publicar as 3 Edge Functions** e configurar o secret `MERCADOPAGO_ACCESS_TOKEN` (`supabase secrets set`).
4. **Cadastrar o webhook** no painel do Mercado Pago apontando pra `webhook-mercadopago`, evento Pagamentos.
5. **Preencher o `.env`** local (`EXPO_PUBLIC_SUPABASE_URL`/`EXPO_PUBLIC_SUPABASE_ANON_KEY`) com as credenciais do projeto Supabase novo.
6. **`npm install` e testar de ponta a ponta**: cadastro do casal → onboarding → adicionar presente → abrir o link público `/c/<slug>` → presentear com um Pix de valor baixo de verdade → confirmar que aparece no Painel → registrar um repasse.
7. Nunca foi rodado `npx expo export -p web` nem qualquer build — não há garantia de que está 100% livre de erro de sintaxe/import até isso ser feito.
8. Ícones/splash são placeholders de cor sólida — trocar por arte de verdade antes de gerar build pra loja.
9. Decidir domínio/deploy (Netlify, como o Marcato?) — `netlify.toml` já está no repo apontando pra `npx expo export -p web`, mas o site ainda não foi conectado a nada.

## 📋 Próximos passos sugeridos (ordem)
1. Rodar as pendências 1–5 acima (todas manuais, fora do código).
2. Testar o fluxo ponta a ponta localmente (`npx expo start --web`), incluindo um Pix de R$ 1 de verdade.
3. Deploy do site (Netlify, conectado ao repo `marcato-app/lista-casamento`, igual ao Marcato).
4. Ajustar a taxa padrão (`casais.taxa_percentual`, hoje 7%) se quiser outro número.
5. Considerar recuperação de senha do casal (cortado do MVP de propósito).
