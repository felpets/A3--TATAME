-- Criação de acessos pelo administrador do TATAME.
begin;

-- Valida o perfil do solicitante e o vínculo com o mestre antes de criar a conta.
create or replace function public.tatame_validar_novo_acesso(p_mestre_id integer)
returns text language sql stable security invoker set search_path = ''
as $$
  select case
    when not tatame_privado.eh_admin() then 'sem_permissao'
    when p_mestre_id is not null and not exists (
      select 1 from public.mestre where id = p_mestre_id
    ) then 'mestre_inexistente'
    else 'ok'
  end
$$;

revoke all on function public.tatame_validar_novo_acesso(integer) from public, anon;
grant execute on function public.tatame_validar_novo_acesso(integer) to authenticated;

-- A conta e o perfil são gravados na mesma transação do Supabase Auth.
create or replace function tatame_privado.criar_perfil_novo_acesso()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  acesso jsonb := new.raw_app_meta_data -> 'tatame_novo_acesso';
  autor_id uuid := (acesso ->> 'autor_id')::uuid;
  papel text := acesso ->> 'papel';
  mestre_id integer := (acesso ->> 'mestre_id')::integer;
begin
  -- A função de servidor grava a solicitação nos metadados administrativos.
  perform 1 from public.perfil_usuario p
    where p.id = autor_id and p.papel = 'administrador' for share;
  if not found then
    raise exception 'Somente administradores podem cadastrar acessos.' using errcode = '42501';
  end if;

  if papel is null or papel not in ('administrador', 'mestre')
     or ((papel = 'mestre') <> (mestre_id is not null)) then
    raise exception 'Perfil de acesso inválido.' using errcode = '22023';
  end if;

  insert into public.perfil_usuario (id, papel, mestre_id)
  values (new.id, papel, mestre_id);
  return new;
end;
$$;

revoke all on function tatame_privado.criar_perfil_novo_acesso() from public, anon, authenticated;

create or replace trigger tatame_criar_perfil_novo_acesso
after insert on auth.users for each row
when (new.raw_app_meta_data ? 'tatame_novo_acesso')
execute function tatame_privado.criar_perfil_novo_acesso();

notify pgrst, 'reload schema';
commit;
