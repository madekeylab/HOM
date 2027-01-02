import numpy as np,subprocess,wave
sr=48000;L=int(31.25*sr);B=31.25/64
m=np.frombuffer(subprocess.run("ffmpeg -v error -i audio/music.mp3 -af atempo=1.024 -ar 48000 -ac 2 -f f32le -".split(),capture_output=True).stdout,'<f4').reshape(-1,2)
b=lambda x:int(round(x*B*sr))
mix=np.zeros((L,2));rng=np.random.default_rng(3)
def lowpass(x,fc):
    X=np.fft.rfft(x,axis=0);f=np.fft.rfftfreq(len(x),1/sr);return np.fft.irfft(X/(1+(f/fc)**4)[:,None],len(x),axis=0)
T=np.arange(L)/sr
e1=int(20.16*sr);mix[:e1]=m[:e1];s2=b(45);mix[s2:]=m[b(29):b(29)+L-s2]
lp=lowpass(mix,420)*1.25;w=np.interp(T,[11.56,11.62,14.1,14.45],[0,1,1,0])[:,None]
mix=mix*(1-w)+lp*w
f=int(.02*sr);mix[e1-f:e1]*=np.linspace(1,0,f)[:,None]
fx=np.zeros((L+sr,2))
def put(t,x,g=1,pan=0):
    i=int(t*sr)%L;y=np.stack([x*(1-max(0,pan)),x*(1+min(0,pan))],1)*g;fx[i:i+len(y)]+=y[:len(fx)-i]
def band(n,lo,hi):
    X=np.fft.rfft(rng.normal(size=n));f=np.fft.rfftfreq(n,1/sr);X*=(f>lo)*(f<hi);x=np.fft.irfft(X,n);return x/np.abs(x).max()
def thock(f0=190,d=.09):
    n=int(d*sr);t=np.arange(n)/sr;return np.sin(2*np.pi*f0*t*(1-t*1.5))*np.exp(-t*55)+.5*band(n,1800,6500)*np.exp(-t*240)+.25*np.sin(2*np.pi*f0*2.7*t)*np.exp(-t*90)
def whoosh(d=.35):
    n=int(d*sr);t=np.linspace(0,1,n);return (band(n,300,1800)*(1-t)+band(n,900,5000)*t)*np.sin(np.pi*t)**2
def rip(d=.32):
    n=int(d*sr);t=np.arange(n)/sr;gate=(rng.random(n//220+1)>.35).repeat(220)[:n];return band(n,1200,9000)*gate*np.exp(-t*7)
def pop(f=420):
    n=int(.1*sr);t=np.arange(n)/sr;return np.sin(2*np.pi*(f*t+2600*t*t))*np.exp(-t*38)
def slam():
    n=int(.35*sr);t=np.arange(n)/sr;return np.sin(2*np.pi*75*t)*np.exp(-t*16)+.6*band(n,80,900)*np.exp(-t*30)
for t in(31.02,1.78,3.72,4.3,9.0,10.55,13.05,18.2,19.08,24.5,25.5,28.3,30.72):put(t,whoosh(),.34)
for t,p in((5.07,-.3),(6.07,.3),(7.1,0)):put(t,pop(),.4,p)
for r in(15.6,16.53,17.5):put(r,rip(),.45);put(r,slam(),.35)
for t in(7.98,20.14):put(t,slam(),.8)
put(8.03,slam(),.5)
for t in(1.08,9.72,10.2,18.92,19.48,26.37,27.57):put(t,thock(240),.5)
put(11.6,thock(330,.06),.8);put(14.44,thock(330,.06),.8)
for i in range(7):put(21.02+i*.085+.06,thock(175+18*(i%3)),.95,(i-3)/5)
for i in range(3):put(20.22+i*.19,band(int(.05*sr),2000,9000)*np.linspace(1,0,int(.05*sr)),.22)
k=np.arange(61,64)
for q in range(60,63):put((q+.2)*B if 0 else q*B+.03,thock(150 if q%2 else 200),.85,.4 if q%2 else -.4)
fx[:sr]+=fx[L:];fx=fx[:L]
out=mix*.78+fx*.62;out=np.tanh(out*1.05);out/=np.abs(out).max()/.93
with wave.open('audio/mix.wav','wb') as o:o.setnchannels(2);o.setsampwidth(2);o.setframerate(sr);o.writeframes((out*32767).astype('<i2').tobytes())
