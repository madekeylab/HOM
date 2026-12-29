-- 탈퇴: 본인 계정과 글·답글·방문 기록을 함께 지운다. 승인된 가게는 등록자 표시만 지워지고 남는다.
create function public.delete_me() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '42501'; end if;
  delete from public.shops where created_by = auth.uid() and status <> 'approved';
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
