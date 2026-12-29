#!/bin/sh
# 임시 PostgreSQL에서만 권한 규칙을 시험한다. 사용: sh supabase/tests/run.sh   (postgresql 16, root면 postgres 계정으로 실행)
H=$(cd "$(dirname "$0")/.." && pwd); B=${PGBIN:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d)
R=""; [ "$(id -u)" = 0 ] && { chown postgres "$D"; R="runuser -u postgres --"; }
cd "$D" || exit 1
$R "$B/initdb" -D "$D/db" -A trust -U postgres -E UTF8 --locale=C >/dev/null && $R "$B/pg_ctl" -D "$D/db" -o "-k $D -c listen_addresses=''" -l "$D/log" -w start >/dev/null || exit 1
cat "$H/tests/stub.sql" "$H/migrations/"*.sql "$H/tests/rules.sql" | psql -h "$D" -U postgres -v ON_ERROR_STOP=1 -q >"$D/out" 2>&1; E=$?
$R "$B/pg_ctl" -D "$D/db" -m fast stop >/dev/null
grep -E "PASS|FAIL|ERROR|DETAIL|LINE" "$D/out" | sed 's/^NOTICE: *//'; N=$(grep -c "FAIL" "$D/out"); echo "통과 $(grep -c PASS "$D/out") 실패 $N (임시 폴더 $D)"
[ "$E" = 0 ] && [ "$N" = 0 ]
