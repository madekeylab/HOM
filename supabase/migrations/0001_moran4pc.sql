-- 모란네조각 전용 새 프로젝트용. 기존 모란한조각·모란세조각 DB에는 실행하지 않는다.
-- 원칙: 브라우저는 믿지 않는다. 승인·점주·확인 표시는 관리자 함수로만 바뀐다. GPS 좌표는 저장하지 않는다.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nick text not null check (char_length(btrim(nick)) between 1 and 12),
  created_at timestamptz not null default now());
create table public.admins (user_id uuid primary key references auth.users on delete cascade);

create table public.shops (
  id text primary key default 's-' || replace(gen_random_uuid()::text, '-', ''),
  created_by uuid default auth.uid() references public.profiles on delete set null,
  owner_id uuid references public.profiles on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 24),
  cat text not null check (cat in ('cafe', 'food', 'bar', 'craft', 'goods', 'life')),
  building_id text not null,
  floor int check (floor between -10 and 100 and floor <> 0),
  unit text check (char_length(unit) <= 10),
  lat float8 not null check (lat between 37.42 and 37.44),
  lng float8 not null check (lng between 127.12 and 127.145),
  address text check (char_length(address) <= 80),
  tagline text check (char_length(tagline) <= 40),
  symbol text not null default 'house' check (symbol ~ '^[a-z]{2,16}$'),
  color text not null default '#E39CA6' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  entrance_estimated boolean not null default true,
  verified boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now());
create table public.owner_claims (
  id uuid primary key default gen_random_uuid(),
  shop_id text not null references public.shops on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  note text not null check (char_length(note) between 1 and 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(), decided_at timestamptz);
create unique index one_open_claim on public.owner_claims (shop_id, user_id) where status = 'pending';
create table public.events (
  id uuid primary key default gen_random_uuid(),
  shop_id text not null references public.shops on delete cascade,
  title text not null check (char_length(title) between 1 and 40),
  body text not null default '' check (char_length(body) <= 300),
  starts_on date not null default current_date, ends_on date,
  check (ends_on is null or ends_on >= starts_on));
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  shop_id text not null references public.shops on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null default '' check (char_length(body) <= 500),
  vis text not null default 'public' check (vis in ('public', 'private')),
  by_owner boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now(), edited_at timestamptz);
create index on public.posts (shop_id, created_at desc);
create table public.post_media (
  path text primary key,
  post_id uuid not null references public.posts on delete cascade,
  type text not null check (type in ('image', 'video')));
create index on public.post_media (post_id);
create table public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now());
create index on public.replies (post_id);
create table public.reports (
  post_id uuid not null references public.posts on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(), primary key (post_id, reporter_id));
-- 방문 도장은 본인만 본다. 기기가 보낸 주장이므로 혜택 지급의 근거로 쓰지 않는다.
create table public.visits (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  shop_id text not null references public.shops on delete cascade,
  day date not null default (now() at time zone 'Asia/Seoul')::date,
  floor_verified boolean not null default false,
  primary key (user_id, shop_id, day));

-- 권한 확인 함수
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;
create function public.owns(s text) returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.shops where id = s and status = 'approved' and owner_id = (select auth.uid())) $$;

create function public.stamp_post() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.by_owner := public.owns(new.shop_id);
  elsif new.body is distinct from old.body then new.edited_at := now(); end if;
  return new;
end $$;
create trigger stamp_post before insert or update on public.posts for each row execute function public.stamp_post();

create function public.review_shop(s text, ok boolean, is_verified boolean default false) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.shops set status = case when ok then 'approved' else 'rejected' end, verified = ok and is_verified where id = s;
  if not found then raise exception 'no shop'; end if;
end $$;
create function public.review_claim(c uuid, ok boolean) returns void language plpgsql security definer set search_path = '' as $$
declare r public.owner_claims;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.owner_claims set status = case when ok then 'approved' else 'rejected' end, decided_at = now() where id = c and status = 'pending' returning * into r;
  if not found then raise exception 'no pending claim'; end if;
  if ok then update public.shops set owner_id = r.user_id where id = r.shop_id; end if;
end $$;
create function public.hide_post(p uuid, h boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.posts set hidden = h where id = p;
end $$;

-- 기본 권한을 모두 거두고, 쓸 수 있는 열만 연다
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin(), public.owns(text) to anon, authenticated;
grant execute on function public.review_shop(text, boolean, boolean), public.review_claim(uuid, boolean), public.hide_post(uuid, boolean) to authenticated;
grant select on public.profiles, public.shops, public.events, public.posts, public.post_media, public.replies to anon, authenticated;
grant select on public.owner_claims, public.reports, public.visits to authenticated;
grant insert (id, nick), update (nick) on public.profiles to authenticated;
grant insert (name, cat, building_id, floor, unit, lat, lng, address, tagline, symbol, color) on public.shops to authenticated;
grant update (name, cat, tagline, symbol, color) on public.shops to authenticated;
grant insert (shop_id, note) on public.owner_claims to authenticated;
grant insert (shop_id, title, body, starts_on, ends_on), update (title, body, starts_on, ends_on), delete on public.events to authenticated;
grant insert (shop_id, body, vis), update (body, vis), delete on public.posts to authenticated;
grant insert, delete on public.post_media to authenticated;
grant insert (post_id, body), delete on public.replies to authenticated;
grant insert (post_id) on public.reports to authenticated;
grant insert (shop_id), delete on public.visits to authenticated;

alter table public.profiles enable row level security; alter table public.admins enable row level security;
alter table public.shops enable row level security; alter table public.owner_claims enable row level security;
alter table public.events enable row level security; alter table public.posts enable row level security;
alter table public.post_media enable row level security; alter table public.replies enable row level security;
alter table public.reports enable row level security; alter table public.visits enable row level security;

create policy read on public.profiles for select using (true);
create policy mine_i on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy mine_u on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy read on public.shops for select using (status = 'approved' or created_by = (select auth.uid()) or public.is_admin());
create policy propose on public.shops for insert to authenticated with check (created_by = (select auth.uid()) and status = 'pending' and not verified and owner_id is null);
create policy owner_u on public.shops for update to authenticated using (public.owns(id)) with check (owner_id = (select auth.uid()));
create policy read on public.owner_claims for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy ask on public.owner_claims for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.shops s where s.id = shop_id and s.status = 'approved'));
create policy read on public.events for select using (exists (select 1 from public.shops s where s.id = shop_id));
create policy owner_i on public.events for insert to authenticated with check (public.owns(shop_id));
create policy owner_u on public.events for update to authenticated using (public.owns(shop_id)) with check (public.owns(shop_id));
create policy owner_d on public.events for delete to authenticated using (public.owns(shop_id));
create policy read on public.posts for select using (author_id = (select auth.uid()) or public.is_admin() or (vis = 'public' and not hidden and exists (select 1 from public.shops s where s.id = shop_id)));
create policy mine_i on public.posts for insert to authenticated with check (author_id = (select auth.uid()) and exists (select 1 from public.shops s where s.id = shop_id));
create policy mine_u on public.posts for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy mine_d on public.posts for delete to authenticated using (author_id = (select auth.uid()) or public.is_admin());
-- 아래 표들은 글이 보이는 사람에게만 보인다(posts 정책이 하위 질의에도 적용된다)
create policy read on public.post_media for select using (exists (select 1 from public.posts p where p.id = post_id));
create policy mine_i on public.post_media for insert to authenticated with check (split_part(path, '/', 1) = (select auth.uid())::text and exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())));
create policy mine_d on public.post_media for delete to authenticated using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())));
create policy read on public.replies for select using (exists (select 1 from public.posts p where p.id = post_id));
create policy mine_i on public.replies for insert to authenticated with check (author_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));
create policy mine_d on public.replies for delete to authenticated using (author_id = (select auth.uid()) or public.is_admin());
create policy read on public.reports for select to authenticated using (reporter_id = (select auth.uid()) or public.is_admin());
create policy mine_i on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));
create policy read on public.visits for select to authenticated using (user_id = (select auth.uid()));
create policy mine_i on public.visits for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.shops s where s.id = shop_id and s.status = 'approved'));
create policy mine_d on public.visits for delete to authenticated using (user_id = (select auth.uid()));

-- 사진·영상: 비공개 보관함. 글을 볼 수 있는 사람만 파일을 읽는다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('moran4pc', 'moran4pc', false, 41943040, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']);
create policy m4_read on storage.objects for select using (bucket_id = 'moran4pc' and ((storage.foldername(name))[1] = (select auth.uid())::text or exists (select 1 from public.post_media m where m.path = name)));
create policy m4_put on storage.objects for insert to authenticated with check (bucket_id = 'moran4pc' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy m4_del on storage.objects for delete to authenticated using (bucket_id = 'moran4pc' and (storage.foldername(name))[1] = (select auth.uid())::text);
