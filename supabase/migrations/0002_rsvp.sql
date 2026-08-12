-- Confirmação de presença (RSVP) dos convidados -- separado da lista
-- de presentes de propósito, já que nem todo convidado presenteia mas
-- o casal precisa saber quem vem pra festa.

create table confirmacoes (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null references casais(id) on delete cascade,
  nome_convidado text not null,
  vai_comparecer boolean not null,
  quantidade_pessoas integer not null default 1 check (quantidade_pessoas > 0),
  mensagem text,
  created_at timestamptz not null default now()
);

create index confirmacoes_casal_id_idx on confirmacoes(casal_id);

alter table confirmacoes enable row level security;

-- Qualquer convidado pode confirmar presença sem login (a validade do
-- casal_id já é garantida pela foreign key -- não dá pra inserir uma
-- confirmação apontando pra um casal que não existe).
create policy "confirmacoes_insert_publico" on confirmacoes
  for insert with check (true);

-- Só o dono do casal vê a lista de quem confirmou.
create policy "confirmacoes_select_dono" on confirmacoes
  for select using (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );
