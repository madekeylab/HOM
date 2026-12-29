create function pg_temp.t(who text, name text, q text, want text) returns void language plpgsql as $$
declare got text; n bigint;
begin
  perform set_config('test.uid', case who when 'anon' then '' else '00000000-0000-0000-0000-00000000000' || who end, true);
  execute 'set local role ' || case who when 'anon' then 'anon' else 'authenticated' end;
  begin
    if q ilike 'select count%' then execute q into n; else execute q; get diagnostics n = row_count; end if; got := n::text;
  exception when insufficient_privilege then got := 'denied'; when unique_violation or check_violation then got := 'invalid'; end;
  reset role; raise notice '% %', case when got = want then 'PASS' else 'FAIL' end, name || case when got = want then '' else ' (기대 ' || want || ', 실제 ' || got || ')' end;
end $$;
-- 1 손님, 2 점주, 3 다른 손님, 9 관리자
insert into auth.users select ('00000000-0000-0000-0000-00000000000' || i)::uuid from unnest(array[1, 2, 3, 9]) i;
insert into admins values ('00000000-0000-0000-0000-000000000009');
delete from shops; -- 시험은 가게 하나로 한다
insert into shops (id, name, cat, building_id, lat, lng, status) values ('a', '가', 'cafe', 'b', 37.43, 127.13, 'approved');
do $do$
declare i int; pid uuid; cid uuid; sid text; ins text := $$insert into shops (name, cat, building_id, floor, lat, lng) values ('새 가게', 'bar', 'b', -1, 37.43, 127.13)$$;
begin
  foreach i in array array[1, 2, 3, 9] loop perform pg_temp.t(i::text, '프로필 만들기 ' || i, format('insert into profiles (id, nick) values (auth.uid(), %L)', '손님' || i), '1'); end loop;
  perform pg_temp.t('1', '남의 프로필은 못 고침', $$update profiles set nick = 'x' where id <> auth.uid()$$, '0');
  perform pg_temp.t('anon', '로그인 없이 가게 등록 불가', ins, 'denied');
  perform pg_temp.t('2', '가게 등록 신청', ins, '1');
  perform pg_temp.t('2', '스스로 승인 상태로 등록 불가', $$insert into shops (name, cat, building_id, lat, lng, status) values ('x', 'bar', 'b', 37.43, 127.13, 'approved')$$, 'denied');
  perform pg_temp.t('2', '확인 표시 스스로 못 붙임', $$update shops set verified = true$$, 'denied');
  perform pg_temp.t('2', '모란 밖 좌표 거부', $$insert into shops (name, cat, building_id, lat, lng) values ('x', 'bar', 'b', 35, 127.13)$$, 'invalid');
  perform pg_temp.t('1', '승인 전 가게는 남에게 안 보임', 'select count(*) from shops', '1');
  perform pg_temp.t('2', '신청자는 자기 가게를 봄', 'select count(*) from shops', '2');
  select id into sid from shops where status = 'pending';
  perform pg_temp.t('2', '손님은 승인 함수 사용 불가', format('select review_shop(%L, true)', sid), 'denied');
  perform pg_temp.t('9', '관리자 승인', format('select review_shop(%L, true)', sid), '1');
  perform pg_temp.t('anon', '승인 뒤 누구나 봄', 'select count(*) from shops', '2');
  perform pg_temp.t('2', '점주 인증 전 이벤트 불가', $$insert into events (shop_id, title) values ('a', '행사')$$, 'denied');
  perform pg_temp.t('2', '점주 신청', $$insert into owner_claims (shop_id, note) values ('a', '사업자등록증 확인 요청')$$, '1');
  perform pg_temp.t('2', '중복 신청 거부', $$insert into owner_claims (shop_id, note) values ('a', '또')$$, 'invalid');
  perform pg_temp.t('1', '남의 점주 신청은 안 보임', 'select count(*) from owner_claims', '0');
  select id into cid from owner_claims;
  perform pg_temp.t('2', '스스로 점주 승인 불가', format('select review_claim(%L, true)', cid), 'denied');
  perform pg_temp.t('9', '관리자 점주 승인', format('select review_claim(%L, true)', cid), '1');
  perform pg_temp.t('2', '점주 이벤트 등록', $$insert into events (shop_id, title) values ('a', '행사')$$, '1');
  perform pg_temp.t('2', '점주 소개 수정', $$update shops set tagline = '안녕' where id = 'a'$$, '1');
  perform pg_temp.t('2', '점주도 위치는 못 바꿈', $$update shops set lat = 37.431 where id = 'a'$$, 'denied');
  perform pg_temp.t('1', '손님은 가게 못 고침', $$update shops set tagline = 'x'$$, '0');
  perform pg_temp.t('2', '점주 글', $$insert into posts (shop_id, body) values ('a', '사장입니다')$$, '1');
  perform pg_temp.t('1', '손님 글', $$insert into posts (shop_id, body) values ('a', '맛있어요')$$, '1');
  perform pg_temp.t('1', '비공개 글', $$insert into posts (shop_id, body, vis) values ('a', '일기', 'private')$$, '1');
  perform pg_temp.t('1', '점주 표시 위조 불가', $$insert into posts (shop_id, body, by_owner) values ('a', 'x', true)$$, 'denied');
  perform pg_temp.t('1', '남의 이름으로 글 불가', $$insert into posts (shop_id, body, author_id) values ('a', 'x', '00000000-0000-0000-0000-000000000002')$$, 'denied');
  perform pg_temp.t('anon', '점주 글만 점주 표시', 'select count(*) from posts where by_owner', '1');
  perform pg_temp.t('3', '비공개 글은 남에게 안 보임', 'select count(*) from posts', '2');
  perform pg_temp.t('2', '점주도 비공개 글은 못 봄', 'select count(*) from posts', '2');
  perform pg_temp.t('3', '남의 글 삭제 불가', 'delete from posts', '0');
  select id into pid from posts where vis = 'private';
  perform pg_temp.t('1', '비공개 글에 사진', format($$insert into post_media values ('00000000-0000-0000-0000-000000000001/a.jpg', %L, 'image')$$, pid), '1');
  perform pg_temp.t('3', '남의 글에 사진 불가', format($$insert into post_media values ('00000000-0000-0000-0000-000000000003/a.jpg', %L, 'image')$$, pid), 'denied');
  perform pg_temp.t('1', '파일 올리기', $$insert into storage.objects values ('moran4pc', '00000000-0000-0000-0000-000000000001/a.jpg')$$, '1');
  perform pg_temp.t('3', '남의 폴더에 올리기 불가', $$insert into storage.objects values ('moran4pc', '00000000-0000-0000-0000-000000000001/b.jpg')$$, 'denied');
  perform pg_temp.t('3', '비공개 사진 파일은 남이 못 읽음', 'select count(*) from storage.objects', '0');
  perform pg_temp.t('1', '글을 공개로 전환', $$update posts set vis = 'public'$$, '2');
  perform pg_temp.t('3', '공개하면 사진 파일도 읽힘', 'select count(*) from storage.objects', '1');
  perform pg_temp.t('2', '답글', format($$insert into replies (post_id, body) values (%L, '고마워요')$$, pid), '1');
  perform pg_temp.t('3', '신고', format('insert into reports (post_id) values (%L)', pid), '1');
  perform pg_temp.t('3', '같은 글 중복 신고 거부', format('insert into reports (post_id) values (%L)', pid), 'invalid');
  perform pg_temp.t('1', '신고한 사람은 글쓴이에게 안 보임', 'select count(*) from reports', '0');
  perform pg_temp.t('3', '손님은 글 숨김 불가', format('select hide_post(%L, true)', pid), 'denied');
  perform pg_temp.t('9', '관리자 글 숨김', format('select hide_post(%L, true)', pid), '1');
  perform pg_temp.t('3', '숨긴 글·답글·사진이 함께 가려짐', format('select count(*) from (select 1 from posts where id = %1$L union all select 1 from replies union all select 1 from post_media union all select 1 from storage.objects) q', pid), '0');
  perform pg_temp.t('1', '방문 도장', $$insert into visits (shop_id) values ('a')$$, '1');
  perform pg_temp.t('1', '하루 한 번만', $$insert into visits (shop_id) values ('a')$$, 'invalid');
  perform pg_temp.t('1', '방문 날짜·층 인증 위조 불가', $$insert into visits (shop_id, day, floor_verified) values ('a', '2020-01-01', true)$$, 'denied');
  perform pg_temp.t('2', '점주도 남의 방문 기록은 못 봄', 'select count(*) from visits', '0');
  perform pg_temp.t('1', '관리자 명단은 못 봄', 'select count(*) from admins', 'denied');
  perform pg_temp.t('anon', '로그인 없이 탈퇴 함수 불가', 'select delete_me()', 'denied');
  perform pg_temp.t('1', '탈퇴', 'select delete_me()', '1');
  perform pg_temp.t('9', '탈퇴하면 글·답글도 사라지고 다른 사람 글은 남음', 'select count(*) from posts', '1');
end $do$;
