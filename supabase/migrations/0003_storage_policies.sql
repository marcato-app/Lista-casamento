-- O bucket "capas" marcado como público só libera leitura -- upload
-- (INSERT) e substituição (UPDATE, usado pelo upsert:true do app)
-- continuam bloqueados pelo RLS de storage.objects até essas policies
-- existirem. Sem isso, "escolher foto" no app dá erro "new row
-- violates row-level security policy".

create policy "capas_upload_autenticado" on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'capas');

create policy "capas_update_autenticado" on storage.objects
  for update
  to authenticated
  using (bucket_id = 'capas')
  with check (bucket_id = 'capas');
