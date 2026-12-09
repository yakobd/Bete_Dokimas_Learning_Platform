-- bootstrap_super_admin.sql
-- Makes one existing, confirmed account the first super admin.
--
-- 1. Register on the site and confirm your email first.
-- 2. On the line starting with "v_email constant text", put that email
--    between the quotes instead of the placeholder.
-- 3. Run this in the Supabase SQL editor.
--
-- It refuses to run if a super admin already exists: after the first one,
-- super admins are made from the Staff page, which logs every change.

do $$
declare
  v_email constant text := 'YOUR-EMAIL@example.com';
  v_uid uuid;
  v_confirmed timestamptz;
begin
  if exists (select 1 from public.user_roles where role = 'super_admin') then
    raise exception 'A super admin already exists. Use the Staff page instead.';
  end if;

  select u.id, u.email_confirmed_at into v_uid, v_confirmed
  from auth.users u
  where lower(u.email) = lower(btrim(v_email));

  if v_uid is null then
    raise exception 'No account with the email %. Register on the site first.', v_email;
  end if;
  if v_confirmed is null then
    raise exception 'The account % has not confirmed its email yet.', v_email;
  end if;

  insert into public.user_roles (user_id, role, granted_by)
  values (v_uid, 'super_admin', null)
  on conflict (user_id, role) do nothing;

  perform public.write_audit(null, 'role.granted', 'user', v_uid::text,
    jsonb_build_object('role', 'super_admin', 'via', 'bootstrap script'));

  raise notice 'Done: % is now super admin.', v_email;
end $$;

-- Shows the result: one row with your email and super_admin.
select p.email, r.role, r.granted_at
from public.user_roles r
join public.profiles p on p.id = r.user_id
where r.role = 'super_admin';
