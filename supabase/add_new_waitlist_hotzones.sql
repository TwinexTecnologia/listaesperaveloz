do $$
begin
  update public.waitlist_requests
  set praca = 'Cidade Nova'
  where praca = 'Cidade nova';

  alter table public.waitlist_requests
  drop constraint if exists waitlist_requests_praca_check;

  alter table public.waitlist_requests
  add constraint waitlist_requests_praca_check
  check (
    praca in (
      'Chapada',
      'Ponta Negra',
      'Centro',
      'Cidade Nova',
      'Santa Etelvina',
      'Tancredo Neves'
    )
  );
exception
  when undefined_table then
    null;
end
$$;
