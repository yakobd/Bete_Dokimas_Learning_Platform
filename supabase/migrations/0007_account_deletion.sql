-- 0007_account_deletion.sql
-- Phase 6: people can delete their own account (decision 22; Google Play
-- requires it).
--
--   delete_own_account()   deletes the signed-in person's account. Everything
--                          that belongs to it goes with it through the
--                          existing "on delete cascade" links: profile,
--                          course requests, progress, exercise answers,
--                          submissions, questions (and their replies), notes.
--
-- Rules:
--   - Only for oneself: the function takes no user id.
--   - Staff (any role, or still assigned to a course) cannot delete their
--     account; the super admin deactivates them first. This also means the
--     last super admin can never delete themselves by accident.
--   - The partner keeps their account and progress. If nobody is left in
--     the couple, the couple row is removed too.
--   - Uploaded submission files are removed by the app before this runs
--     (Supabase does not allow deleting storage files from SQL).
--   - One audit row "account.deleted" is kept, without personal details.
--
-- Safe to re-run.

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_couple uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_roles r where r.user_id = v_uid)
     or exists (select 1 from public.course_teachers ct where ct.user_id = v_uid) then
    raise exception 'staff_account' using errcode = '42501';
  end if;

  select p.couple_id into v_couple from public.profiles p where p.id = v_uid;

  -- Written first; the actor becomes empty once the account is gone.
  perform public.write_audit(v_uid, 'account.deleted', 'user', v_uid::text, '{}'::jsonb);

  delete from auth.users where id = v_uid;

  if v_couple is not null then
    delete from public.couples c
    where c.id = v_couple
      and not exists (select 1 from public.profiles p where p.couple_id = v_couple);
  end if;
end;
$$;

revoke all on function public.delete_own_account() from public, anon, authenticated;
grant execute on function public.delete_own_account() to authenticated;
