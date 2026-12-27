begin;

create schema private;
revoke all on schema private from public;

create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;
revoke all on table public.admins from public, anon, authenticated;
grant select on table public.admins to authenticated;

create policy "Chỉ xem được quyền của chính mình"
  on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create function private.valid_price(item jsonb, price_key text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when not (item ? price_key) then true
    when jsonb_typeof(item -> price_key) = 'null' then true
    when jsonb_typeof(item -> price_key) <> 'number' then false
    else (item ->> price_key)::numeric between 0 and 10000000
     and (item ->> price_key)::numeric % 1 = 0
  end;
$$;

create function private.valid_item(item jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(item) <> 'object' then false
    when jsonb_typeof(item -> 'name') is distinct from 'string' then false
    when char_length(btrim(item ->> 'name')) not between 1 and 120 then false
    when item - array['name', 'dineIn', 'takeaway'] <> '{}'::jsonb then false
    else private.valid_price(item, 'dineIn') and private.valid_price(item, 'takeaway')
  end;
$$;

create function private.valid_items(items jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(items) <> 'array' then false
    when jsonb_array_length(items) > 100 then false
    else not exists (
      select 1 from jsonb_array_elements(items) as entry (item)
      where not private.valid_item(entry.item)
    )
  end;
$$;

create table public.menus (
  menu_date  date primary key,
  items      jsonb not null default '[]'::jsonb check (private.valid_items(items)),
  closed     boolean not null default false,
  note       text check (char_length(note) <= 200),
  published  boolean not null default false,
  revision   integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create function private.stamp_menu()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  new.revision := case when tg_op = 'UPDATE' then old.revision + 1 else 1 end;
  return new;
end;
$$;

create trigger stamp_menu
  before insert or update on public.menus
  for each row execute function private.stamp_menu();

alter table public.menus enable row level security;
revoke all on table public.menus from public, anon, authenticated;

grant select (menu_date, items, closed, note, published, revision, updated_at)
  on public.menus to anon, authenticated;
grant insert (menu_date, items, closed, note, published)
  on public.menus to authenticated;
grant update (items, closed, note, published)
  on public.menus to authenticated;

create policy "Ai cũng xem được thực đơn đã đăng"
  on public.menus for select to anon, authenticated
  using (published);

create policy "Quản trị viên xem mọi thực đơn"
  on public.menus for select to authenticated
  using ((select private.is_admin()));

create policy "Quản trị viên thêm thực đơn"
  on public.menus for insert to authenticated
  with check ((select private.is_admin()));

create policy "Quản trị viên sửa thực đơn"
  on public.menus for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

revoke all on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on function
  private.is_admin(), private.valid_price(jsonb, text), private.valid_item(jsonb), private.valid_items(jsonb)
  to authenticated;

commit;

notify pgrst, 'reload schema';
