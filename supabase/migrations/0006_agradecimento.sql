-- Controle de cartão de agradecimento: o dono marca quem já foi
-- agradecido pelo presente recebido.

alter table pagamentos add column agradecido boolean not null default false;

-- Não existia nenhuma policy de update em "pagamentos" (as escritas
-- normais passam pela Edge Function com service role) -- essa aqui é
-- só pro dono marcar/desmarcar "agradecido" no próprio casal.
create policy "pagamentos_update_dono" on pagamentos
  for update using (
    casal_id in (select id from casais where auth_user_id = auth.uid())
  );
