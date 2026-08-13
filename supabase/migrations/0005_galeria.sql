-- Galeria de fotos dos convidados -- eles sobem foto sem login, mas
-- só aparece pra todo mundo depois que o casal aprova (moderação,
-- mesmo espírito da aprovação de avaliação que o Marcato usa).

create table fotos_convidados (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null references casais(id) on delete cascade,
  nome_convidado text not null,
  foto_url text not null,
  aprovada boolean not null default false,
  criado_em timestamptz not null default now()
);

create index fotos_convidados_casal_id_idx on fotos_convidados(casal_id);

alter table fotos_convidados enable row level security;

-- Convidado sobe a foto sem login (fica pendente até o casal aprovar).
create policy "fotos_insert_publico" on fotos_convidados
  for insert with check (true);

-- Público só vê as já aprovadas...
create policy "fotos_select_publico_aprovadas" on fotos_convidados
  for select using (aprovada = true);

-- ...o dono vê todas as do próprio casal, aprovadas ou não (pra moderar).
create policy "fotos_select_dono" on fotos_convidados
  for select using (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );

-- Só o dono aprova/reprova.
create policy "fotos_update_dono" on fotos_convidados
  for update using (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );

-- Convidado sem login também precisa conseguir subir a foto pro
-- Storage -- libera INSERT anônimo no bucket "capas", mas só dentro da
-- pasta "convidados/" (upload do dono da lista, em outras pastas,
-- continua exigindo login -- ver migration 0003).
create policy "capas_upload_convidado" on storage.objects
  for insert
  to anon
  with check (bucket_id = 'capas' and (storage.foldername(name))[1] = 'convidados');
