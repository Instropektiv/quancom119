select kiem_tra, dat from (values
  (1, 'RLS bật trên menus',
    (select relrowsecurity from pg_class where oid = 'public.menus'::regclass)),
  (2, 'RLS bật trên admins',
    (select relrowsecurity from pg_class where oid = 'public.admins'::regclass)),
  (3, 'Khách không thêm, sửa, xoá được thực đơn',
    not has_any_column_privilege('anon', 'public.menus', 'insert')
    and not has_any_column_privilege('anon', 'public.menus', 'update')
    and not has_table_privilege('anon', 'public.menus', 'delete')),
  (4, 'Khách không xem được danh sách quản trị viên',
    not has_any_column_privilege('anon', 'public.admins', 'select')),
  (5, 'Không ai tự cấp quyền được qua API',
    not has_any_column_privilege('authenticated', 'public.admins', 'insert')
    and not has_any_column_privilege('authenticated', 'public.admins', 'update')
    and not has_table_privilege('authenticated', 'public.admins', 'delete')),
  (6, 'Không ai xoá được thực đơn qua API',
    not has_table_privilege('authenticated', 'public.menus', 'delete')),
  (7, 'Mã người sửa không lộ ra API',
    not has_column_privilege('anon', 'public.menus', 'updated_by', 'select')
    and not has_column_privilege('authenticated', 'public.menus', 'updated_by', 'select')),
  (8, 'Đủ bốn quy tắc cho menus, một cho admins',
    (select count(*) filter (where tablename = 'menus') = 4 and count(*) filter (where tablename = 'admins') = 1
     from pg_policies where schemaname = 'public' and tablename in ('menus', 'admins'))),
  (9, 'Có ít nhất một quản trị viên',
    exists (select 1 from public.admins))
) as checks (thu_tu, kiem_tra, dat)
order by thu_tu;
