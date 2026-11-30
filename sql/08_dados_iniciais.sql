-- Modalidades iniciais e configuração da primeira conta.
-- Execute os arquivos numerados em ordem no SQL Editor do Supabase.

begin;

-- Modalidades e turmas padrão.
insert into public.modalidade (nome) values ('Judô'), ('Jiu-Jitsu') on conflict do nothing;
insert into public.turma (modalidade_id, categoria)
select m.id, c.categoria from public.modalidade m cross join (values ('Infantil'), ('Adulto')) as c(categoria)
where m.nome in ('Judô', 'Jiu-Jitsu') on conflict do nothing;

-- Primeiro administrador.
do $$
declare
  email_admin text := 'felipe.a.padovani@gmail.com'; -- Preencha com o e-mail da conta já criada no Supabase Auth.
  usuario uuid;
begin
  if btrim(email_admin) <> '' then
    select id into usuario from auth.users where lower(email) = lower(btrim(email_admin));
    if usuario is null then
      raise exception 'Crie primeiro a conta de administrador em Authentication > Users.';
    end if;
    insert into public.perfil_usuario (id, papel) values (usuario, 'administrador')
    on conflict (id) do nothing;
    if not exists (select 1 from public.perfil_usuario where id = usuario and papel = 'administrador') then
      raise exception 'A conta informada já está vinculada a outro perfil.';
    end if;
  end if;
end;
$$;

commit;
notify pgrst, 'reload schema';

-- Para criar um perfil de mestre, entre como administrador e cadastre o mestre
-- em Configurações > Mestres. Crie a conta do mestre no Supabase Auth.
-- Depois rode o exemplo abaixo no SQL Editor com o UUID da conta e o RG/CPF
-- cadastrado. A consulta retorna o vínculo quando encontra o mestre.
-- insert into public.perfil_usuario (id, papel, mestre_id)
-- select 'UUID-DO-USUARIO'::uuid, 'mestre', id
-- from public.mestre where rg_cpf = 'DOCUMENTO_CADASTRADO'
-- returning id, mestre_id;
