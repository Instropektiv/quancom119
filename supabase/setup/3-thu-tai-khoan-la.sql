do $$
declare
  old_role text := current_setting('role');
  attempts text[] := array[
    'Thêm thực đơn', $q$insert into public.menus (menu_date, items) values ('1900-01-01', '[]')$q$,
    'Sửa thực đơn', $q$update public.menus set note = 'x'$q$,
    'Xoá thực đơn', $q$delete from public.menus$q$,
    'Tự cấp quyền', $q$insert into public.admins (user_id) values (auth.uid())$q$
  ];
  results jsonb := '[]';
  affected int;
  blocked boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  for i in 1 .. array_length(attempts, 1) by 2 loop
    begin
      execute attempts[i + 1];
      get diagnostics affected = row_count;
      raise exception using errcode = 'C1190';
    exception
      when insufficient_privilege then blocked := true;
      when foreign_key_violation then blocked := false;
      when sqlstate 'C1190' then blocked := affected = 0;
    end;
    results := results || jsonb_build_object('thu', attempts[i], 'bi_chan', blocked);
  end loop;
  perform set_config('role', old_role, true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('com119.ket_qua', results::text, false);
end;
$$;

select ket_qua ->> 'thu' as tai_khoan_la_thu, (ket_qua ->> 'bi_chan')::boolean as bi_chan
from jsonb_array_elements(current_setting('com119.ket_qua')::jsonb) as ket_qua;
