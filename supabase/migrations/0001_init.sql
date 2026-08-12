-- Lista de Casamento — schema inicial
--
-- casais: 1 linha por casal, dono da lista (auth.users via Supabase Auth).
-- presentes: itens da lista (produto com valor fixo, ou "cota livre" tipo
--   vaquinha de lua de mel).
-- pagamentos: cada contribuição de um convidado via Pix (Mercado Pago).
--   Nunca é lido/escrito direto pelo app do convidado — sempre passa pela
--   Edge Function (service role), pra calcular a taxa da plataforma e
--   confirmar o pagamento de verdade com o Mercado Pago antes de gravar.
-- repasses: registro manual de quanto já foi repassado (Pix) pro casal,
--   já que o dinheiro cai todo na conta Mercado Pago da plataforma.

create extension if not exists pgcrypto;

create table casais (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  nome_casal text not null,
  slug text not null unique,
  data_casamento date,
  mensagem text,
  foto_capa text,
  cor_primaria text not null default '#A33C54',
  taxa_percentual numeric not null default 7,
  created_at timestamptz not null default now()
);

create table presentes (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null references casais(id) on delete cascade,
  nome text not null,
  descricao text,
  foto_url text,
  tipo text not null default 'item' check (tipo in ('item', 'cota_livre')),
  valor numeric not null check (valor > 0),
  ativo boolean not null default true,
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);

create table pagamentos (
  id uuid primary key default gen_random_uuid(),
  presente_id uuid not null references presentes(id) on delete cascade,
  casal_id uuid not null references casais(id) on delete cascade,
  nome_convidado text not null,
  mensagem_convidado text,
  valor numeric not null check (valor > 0),
  taxa_valor numeric not null default 0,
  valor_liquido numeric not null default 0,
  mp_payment_id text unique,
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'rejeitado', 'cancelado')),
  created_at timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table repasses (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null references casais(id) on delete cascade,
  valor numeric not null check (valor > 0),
  observacao text,
  criado_em timestamptz not null default now()
);

create index presentes_casal_id_idx on presentes(casal_id);
create index pagamentos_presente_id_idx on pagamentos(presente_id);
create index pagamentos_casal_id_idx on pagamentos(casal_id);
create index repasses_casal_id_idx on repasses(casal_id);

-- View pública com o total já arrecadado por presente (só a soma, nunca
-- os dados do convidado) -- roda com o privilégio de quem criou a view
-- (dono da tabela), então funciona mesmo com RLS de "pagamentos"
-- restrito ao dono do casal.
create view presentes_publico as
select
  p.id,
  p.casal_id,
  p.nome,
  p.descricao,
  p.foto_url,
  p.tipo,
  p.valor,
  p.ativo,
  p.ordem,
  coalesce(sum(pg.valor) filter (where pg.status = 'aprovado'), 0) as arrecadado
from presentes p
left join pagamentos pg on pg.presente_id = p.id
group by p.id;

grant select on presentes_publico to anon, authenticated;

alter table casais enable row level security;
alter table presentes enable row level security;
alter table pagamentos enable row level security;
alter table repasses enable row level security;

-- casais: leitura pública (necessário pra resolver a página pública por
-- slug sem exigir login do convidado); escrita só pelo dono.
create policy "casais_select_publico" on casais
  for select using (true);

create policy "casais_insert_dono" on casais
  for insert with check (auth.uid() = auth_user_id);

create policy "casais_update_dono" on casais
  for update using (auth.uid() = auth_user_id);

create policy "casais_delete_dono" on casais
  for delete using (auth.uid() = auth_user_id);

-- presentes: leitura pública (a lista em si); escrita só pelo dono do
-- casal correspondente.
create policy "presentes_select_publico" on presentes
  for select using (true);

create policy "presentes_insert_dono" on presentes
  for insert with check (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );

create policy "presentes_update_dono" on presentes
  for update using (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );

create policy "presentes_delete_dono" on presentes
  for delete using (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );

-- pagamentos: só o dono do casal enxerga (nome do convidado, mensagem,
-- valor). Toda escrita acontece via Edge Function com service role
-- (bypassa RLS) -- não existe policy de insert/update pra anon/
-- authenticated de propósito, pra ninguém conseguir gravar um
-- "pagamento aprovado" fake direto no banco.
create policy "pagamentos_select_dono" on pagamentos
  for select using (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );

-- repasses: só o dono do casal vê e registra.
create policy "repasses_select_dono" on repasses
  for select using (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );

create policy "repasses_insert_dono" on repasses
  for insert with check (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );
