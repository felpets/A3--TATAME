-- Execute no SQL Editor do Supabase após sql/08_dados_iniciais.sql.
do $$
declare
  turmas_ausentes text;
begin
  select string_agg(m.nome || ' / ' || c.categoria, ', ' order by m.nome, c.categoria)
    into turmas_ausentes
  from (values ('Judô'), ('Jiu-Jitsu')) as m(nome)
  cross join (values ('Infantil'), ('Adulto')) as c(categoria)
  where not exists (
    select 1
    from public.modalidade as modalidade
    join public.turma as turma on turma.modalidade_id = modalidade.id
    where modalidade.nome = m.nome
      and turma.categoria = c.categoria
  );

  if turmas_ausentes is not null then
    raise exception 'Turmas iniciais ausentes: %', turmas_ausentes;
  end if;

  raise notice 'As quatro turmas iniciais estão cadastradas.';
end;
$$;
