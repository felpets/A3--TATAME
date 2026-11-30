-- Base do TATAME. Schema interno e data de referência.
-- Execute os arquivos numerados em ordem no SQL Editor do Supabase.

begin;

create schema if not exists tatame_privado;
revoke all on schema tatame_privado from public, anon;
grant usage on schema tatame_privado to authenticated;

create or replace function tatame_privado.hoje()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

commit;
