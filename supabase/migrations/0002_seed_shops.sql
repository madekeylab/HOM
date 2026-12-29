-- 지도에 이미 있는 가게 12곳. verified=false 는 현장 확인 전이다.
insert into public.shops (id, name, cat, building_id, floor, lat, lng, address, tagline, symbol, color, verified, status, created_by) values
  ('madekey', '메이드키', 'craft', 'sat-b0a8b32b-de74', 3, 37.4309008, 127.1319306, '성남동 3599, 3층', '키보드·키캡을 만지고 나만의 조각을 만드는 공방', 'keycap', '#E39BA8', true, 'approved', null),
  ('cafeyeogi', '카페여기', 'cafe', 'sat-f7fd0533-6223', 1, 37.4312485, 127.131194, 'Seongnam-dong, 번지 1층 3526 KR', '카페', 'cup', '#AD8B72', false, 'approved', null),
  ('nikujo', '니쿠조', 'food', 'sat-f7fd0533-6223', null, 37.4312483, 127.1312618, '둔촌대로101번길 16-20', '일식 고기요리', 'bowl', '#C58F7C', false, 'approved', null),
  ('moranfarm', '모란농장', 'food', 'sat-0b7fd4e9-4589', null, 37.4313093, 127.1317283, '', '음식점', 'leaf', '#8DAE84', false, 'approved', null),
  ('wellow', 'wellow', 'cafe', 'sat-33dcd973-9964', null, 37.4316621, 127.1314147, '중원구 둔촌대로113번길 22', '카페', 'drip', '#8FB09A', false, 'approved', null),
  ('mojae', '모재', 'bar', 'sat-bcb41209-8c64', -1, 37.4314616, 127.1312559, '중원구 둔촌대로113번길 25 지하1층', '지하 1층 바', 'moon', '#9C90BE', false, 'approved', null),
  ('buveur', '비뵈르', 'bar', 'sat-b6f6509a-d045', null, 37.431256, 127.1321728, '22-16 Dunchon-daero 113beon-gil', '와인 바', 'wine', '#B58AA5', false, 'approved', null),
  ('kandocurry', '칸도카레', 'food', 'sat-6ce77957-6a41', null, 37.4312542, 127.1323175, '3585 성남동', '카레 전문점', 'curry', '#DDAE5B', false, 'approved', null),
  ('nuruk', '누룩', 'bar', 'sat-7c16f0ad-41a9', 1, 37.4311468, 127.1310514, '중원구 둔촌대로101번길 16-18 1층', '주점', 'jar', '#B99C6B', false, 'approved', null),
  ('kimgwajang', '김과장고깃집', 'food', 'sat-abe8cdc8-bc7d', 1, 37.4308382, 127.1317929, '21 Seongnam-daero 1130beon-gil, Seongnam-dong', '고기구이', 'grill', '#C98474', false, 'approved', null),
  ('isan', '이산태국식당', 'food', 'sat-b0a8b32b-de74', 1, 37.4308989, 127.1319417, '성남대로1130번길 21-1 1층', '태국 음식점', 'pepper', '#D98B6A', false, 'approved', null),
  ('golmokflower', '골목꽃집', 'goods', 'sat-a10f74d7-8f5b', 1, 37.4316444, 127.1316819, 'Seongnam-dong, 3548번지 1층', '꽃집', 'flower', '#E09AAA', false, 'approved', null);
insert into public.events (shop_id, title, body) values ('madekey', '나만의 조각 카드', '원하는 사진을 골라 조각 카드로 만들어 보세요.');
