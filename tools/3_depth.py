import onnxruntime as ort,numpy as np,cv2,glob,sys,time
s=ort.InferenceSession('depth.onnx');n=s.get_inputs()[0].name
for i in sys.argv[1:]:
    t=time.time();a=cv2.imread(f'img/{i}.png',-1).astype(np.float32)/255;al=a[...,3:];x=(a[...,:3]*al+.16*(1-al))[...,::-1]
    x=cv2.resize(x,(518,770),interpolation=cv2.INTER_AREA);x=(x-[.485,.456,.406])/[.229,.224,.225]
    d=s.run(None,{n:x.transpose(2,0,1)[None].astype(np.float32)})[0].squeeze();np.save(f'eye/{i}_d.npy',d);print(i,d.shape,d.min(),d.max(),time.time()-t,flush=True)
