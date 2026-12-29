"""공개 데이터 내려받기 (OSM Overpass + Overture Maps). 결과는 data/raw/ (git 제외).
사용: python tools/gis/fetch_open_data.py
"""
import concurrent.futures as F, json, pathlib, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as X
import duckdb
RAW = pathlib.Path(__file__).resolve().parents[2] / 'data/raw'
W, S, E, N = 127.12344, 37.42413, 127.14041, 37.43764      # 기준점 반경 750m
REL = '2026-12-16.0'
S3 = 'https://overturemaps-us-west-2.s3.amazonaws.com/'

def osm():
    b = f'{S},{W},{N},{E}'
    keys = ['way[building]', 'relation[building]', 'way[highway]', 'way[railway]', 'way[waterway]', 'relation[waterway]',
            'way[landuse]', 'way[leisure]', 'way[natural]', 'relation[natural=water]', 'way[amenity]', 'node[shop]', 'node[amenity]',
            'node[highway]', 'node[railway]', 'node[natural=tree]', 'node[entrance]']
    q = '[out:json][timeout:50];(' + ''.join(f'{k}({b});' for k in keys) + ');out meta geom;'
    for host in ('overpass.private.coffee', 'overpass.kumi.systems', 'overpass-api.de'):
        try:
            r = urllib.request.urlopen(f'https://{host}/api/interpreter', urllib.parse.urlencode({'data': q}).encode(), timeout=60).read()
            json.loads(r); (RAW / 'osm_moran.json').write_bytes(r); return print('osm', len(r), host)
        except Exception as e: print(host, e, file=sys.stderr)
    raise SystemExit('Overpass 실패')

def overture(theme, typ):
    files, tok, ns = [], '', '{http://s3.amazonaws.com/doc/2006-03-01/}'
    while True:
        u = f'{S3}?list-type=2&prefix=release/{REL}/theme={theme}/type={typ}/' + (f'&continuation-token={urllib.parse.quote(tok)}' if tok else '')
        x = X.fromstring(urllib.request.urlopen(u, timeout=30).read())
        files += [k.text for k in x.iter(ns + 'Key')]; tok = x.findtext(ns + 'NextContinuationToken') or ''
        if not tok: break
    db = duckdb.connect(); db.execute('install httpfs;load httpfs;install spatial;load spatial')
    col = lambda p, s: f"max(case when path_in_schema='bbox, {p}' then stats_{s}::double end)"
    def hit(f):   # row group 통계로 지역이 겹치는 파일만 고른다
        n = db.cursor().execute(f"select count(*) from (select {col('xmin','min')} a,{col('xmax','max')} b,{col('ymin','min')} c,{col('ymax','max')} d "
              f"from parquet_metadata('{S3+f}') group by row_group_id) where a<{E} and b>{W} and c<{N} and d>{S}").fetchone()[0]
        return f if n else None
    with F.ThreadPoolExecutor(12) as p: got = [S3 + f for f in p.map(hit, files) if f]
    db.execute(f"copy (select * exclude(geometry), ST_AsGeoJSON(geometry) gj from read_parquet({got}) where bbox.xmin<{E} and bbox.xmax>{W} "
               f"and bbox.ymin<{N} and bbox.ymax>{S}) to '{RAW}/overture_{typ}.json' (format json, array true)")
    print('overture', typ, len(got), 'files')

if __name__ == '__main__':
    RAW.mkdir(parents=True, exist_ok=True); osm(); overture('buildings', 'building'); overture('places', 'place')
    (RAW / 'fetched.json').write_text(json.dumps({'date': time.strftime('%Y-%m-%d'), 'overture_release': REL}))
