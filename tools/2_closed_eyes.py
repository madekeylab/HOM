import sys,json,base64,urllib.request,urllib.error,io,os,uuid,time,concurrent.futures as cf
from PIL import Image
import mediapipe as mp,numpy as np
from mediapipe.tasks.python import vision,BaseOptions
import threading;L=threading.Lock()
det=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path='face.task')))
def one(i):
    if i=='04':
        while not os.path.exists('img/04.png'): time.sleep(1)
        time.sleep(1)
    a=Image.open(f'img/{i}.png').convert('RGBA');bg=Image.new('RGBA',a.size,(40,40,44,255));bg.alpha_composite(a);bg=bg.convert('RGB')
    with L: r=det.detect(mp.Image(mp.ImageFormat.SRGB,np.ascontiguousarray(bg)))
    p=np.array([[q.x*a.width,q.y*a.height,q.z*a.width] for q in r.face_landmarks[0]]);np.save(f'eye/{i}_lm.npy',p)
    c=(p[:,:2].max(0)+p[:,:2].min(0))/2;h=int(np.ptp(p[:,1])*.72);box=[int(c[0]-h),int(c[1]-h),int(c[0]+h),int(c[1]+h)]
    json.dump(box,open(f'eye/{i}_box.json','w'));f=f'eye/{i}.png'
    if os.path.exists(f): return i,'skip'
    b=io.BytesIO();bg.crop(box).resize((1024,1024),Image.LANCZOS).save(b,'PNG');bd=uuid.uuid4().hex
    d=b''
    for k,v in dict(model='gpt-image-2.6-sunburst',size='1024x1024',quality='high',prompt='Same photograph, same woman, exact same position, framing, lighting, hair and colours. The only change: both of her eyes are now gently and fully closed, relaxed upper lids with natural lashes. Everything else stays pixel-identical.').items(): d+=f'--{bd}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    d+=f'--{bd}\r\nContent-Disposition: form-data; name="image"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n'.encode()+b.getvalue()+f'\r\n--{bd}--\r\n'.encode()
    try:
        r=json.load(urllib.request.urlopen(urllib.request.Request('https://api.openai.com/v1/images/edits',d,{'Authorization':'Bearer '+os.environ['OPENAI_API_KEY'],'content-type':f'multipart/form-data; boundary={bd}'}),timeout=300));open(f,'wb').write(base64.b64decode(r['data'][0]['b64_json']));return i,'ok'
    except urllib.error.HTTPError as e: return i,e.read()[:300]
with cf.ThreadPoolExecutor(5) as x:
    for r in x.map(one,[f'{k:02d}' for k in range(1,11)]): print(r,flush=True)
