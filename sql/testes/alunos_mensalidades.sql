-- Execute no SQL Editor do Supabase após os scripts de instalação.
-- Os registros fictícios são descartados ao final da transação.
begin;

do $$
declare
  hoje date := tatame_privado.hoje();
  mes_atual date := date_trunc('month', hoje)::date;
  mestre_teste integer;
  responsavel_teste integer;
  ids_alunos integer[];
  pagas bigint;
  atrasadas bigint;
  pendentes bigint;
  total_pago numeric;
begin
  insert into public.mestre (nome, rg_cpf, faixa)
  values ('Mestre fictício', 'TESTE-SQL-' || left(gen_random_uuid()::text, 8), 'Preta')
  returning id into mestre_teste;

  insert into public.responsavel (nome, cpf, telefone)
  values ('Responsável fictício', '00000000000', '00000000000')
  returning id into responsavel_teste;

  with novos_alunos as (
    insert into public.aluno (
      nome, cpf, rg, telefone, endereco, data_nasc, data_matricula,
      mestre_id, responsavel_id
    )
    select 'Aluno fictício ' || numero,
           lpad(numero::text, 11, '0'),
           'TESTE-' || numero,
           '00000000000',
           'Endereço fictício',
           (hoje - make_interval(years => case when numero <= 2 then 12 else 25 end))::date,
           (mes_atual - interval '2 months')::date,
           mestre_teste,
           case when numero <= 2 then responsavel_teste end
    from generate_series(1, 6) as alunos(numero)
    returning id
  )
  select array_agg(id) into ids_alunos from novos_alunos;

  if coalesce(cardinality(ids_alunos), 0) <> 6 then
    raise exception 'Esperava cadastrar seis alunos fictícios.';
  end if;

  -- Cada aluno recebe uma mensalidade paga, uma atrasada e uma pendente.
  insert into public.mensalidade (aluno_id, valor, competencia, vencimento)
  select aluno_id, c.valor, c.competencia, c.vencimento
  from unnest(ids_alunos) as alunos(aluno_id)
  cross join (values
    (120.00, (mes_atual - interval '2 months')::date, hoje - 40),
    (130.00, (mes_atual - interval '1 month')::date, hoje - 10),
    (140.00, mes_atual, hoje + 10)
  ) as c(valor, competencia, vencimento);

  insert into public.pagamento (mensalidade_id, data_pagamento, valor_pago, forma)
  select id, hoje - 35, valor, 'Pix'
  from public.mensalidade
  where aluno_id = any(ids_alunos)
    and competencia = (mes_atual - interval '2 months')::date;

  select count(*) filter (where status = 'pago'),
         count(*) filter (where status = 'atrasado'),
         count(*) filter (where status = 'pendente'),
         sum(valor_pago)
    into pagas, atrasadas, pendentes, total_pago
  from public.situacao_mensalidade
  where aluno_id = any(ids_alunos);

  if pagas <> 6 or atrasadas <> 6 or pendentes <> 6
     or total_pago is distinct from 720.00 then
    raise exception 'Resultado inesperado: % pagas, % atrasadas, % pendentes e R$ % recebidos.',
      pagas, atrasadas, pendentes, total_pago;
  end if;

  raise notice 'Teste aprovado: 6 alunos, 18 mensalidades e R$ 720,00 recebidos.';
end;
$$;

rollback;
