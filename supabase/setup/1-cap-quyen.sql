do $$
declare
  admin_email text := 'EMAIL-CUA-ME@example.com';
  target uuid;
begin
  select id into target from auth.users where lower(email) = lower(btrim(admin_email));
  if target is null then
    raise exception 'Chưa có tài khoản % trong Authentication > Users.', admin_email;
  end if;
  insert into public.admins (user_id) values (target) on conflict do nothing;
end;
$$;

select users.email, users.email_confirmed_at is not null as da_xac_nhan, admins.created_at as cap_quyen_luc
from public.admins join auth.users on users.id = admins.user_id
order by admins.created_at;

