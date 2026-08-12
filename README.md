# Lista de Casamento

App (React Native + Expo, funciona também na web) pra casais montarem a
lista de presentes do casamento. O convidado escolhe um item ou uma
"cota" (vaquinha, ex: lua de mel), paga via Pix na hora — sem precisar
criar conta — e a plataforma fica com uma % do valor (taxa configurável
por casal, `casais.taxa_percentual`, 7% por padrão).

## Como rodar localmente

### 1. Instale o Node.js
https://nodejs.org (versão LTS).

### 2. Configure o `.env`
Copie `.env.example` pra `.env` e preencha com as credenciais do seu
projeto Supabase (Project Settings → API).

```
cp .env.example .env
```

### 3. Instale as dependências e rode
```
npm install
npx expo start
```
Escaneie o QR code com o app **Expo Go** (Android) ou a câmera do
iPhone. Pra testar no navegador: `npx expo start --web`.

## Configurar o backend (Supabase)

1. Rode a migration `supabase/migrations/0001_init.sql` no SQL Editor
   do seu projeto Supabase — cria as tabelas `casais`, `presentes`,
   `pagamentos`, `repasses`, a view pública `presentes_publico` e as
   políticas de RLS.
2. Crie um bucket de **Storage público** chamado `capas` (usado pra
   foto de capa do casal e foto de cada presente). Não tem como criar
   bucket via SQL — é em Storage → New bucket no painel.
3. Publique as 3 Edge Functions (pasta `supabase/functions/`):
   ```
   supabase functions deploy criar-pagamento-pix
   supabase functions deploy consultar-pagamento
   supabase functions deploy webhook-mercadopago
   ```
4. Configure o segredo do Mercado Pago:
   ```
   supabase secrets set MERCADOPAGO_ACCESS_TOKEN=seu_access_token_de_producao
   ```
5. No painel do Mercado Pago (Developers → Sua aplicação → Webhooks),
   cadastre a URL pública da função `webhook-mercadopago` pro evento
   **Pagamentos**.

## Como funciona o dinheiro

O Pix cai direto na conta Mercado Pago da plataforma (não exige o casal
ter conta própria nem autorizar nada via OAuth — decisão pensada pra
não ter fricção nenhuma pro casal usar). O Painel do casal mostra
quanto foi arrecadado, quanto é taxa e quanto falta repassar; o repasse
em si (Pix da conta da plataforma pro casal) é manual por enquanto —
o dono confirma no botão "Registrar repasse feito pro casal" depois de
mandar o Pix de verdade. Automatizar esse repasse é um passo natural
pra depois, quando o volume justificar.

## Link público da lista

Cada casal tem uma página pública em `/c/<slug-que-ele-escolheu>` (sem
login). É esse link que o casal manda pros convidados.

## O que falta pro V2 (não é bug, é escopo cortado de propósito)
- Recuperação de senha do casal (esqueci minha senha).
- Repasse automático pro casal (hoje é manual, registrado no Painel).
- Editar/reordenar a ordem dos presentes na lista (hoje é só ordem de
  criação).
- Domínio próprio / subdomínio por casal (hoje é só o path `/c/<slug>`).
