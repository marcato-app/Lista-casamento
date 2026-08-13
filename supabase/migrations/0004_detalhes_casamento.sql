-- Detalhes do casamento pra página pública: história do casal, e
-- local/horário separados pra cerimônia e festa (às vezes são lugares
-- diferentes). Tudo opcional -- casal que não quiser preencher, a
-- seção some sozinha na página pública.

alter table casais
  add column historia text,
  add column local_cerimonia text,
  add column horario_cerimonia text,
  add column local_festa text,
  add column horario_festa text;
