import re
src=open('../sfx.py').read()
pre,rest=src.split("mix=np.zeros((L,2));rng=np.random.default_rng(3)\n")
exec(pre.replace('audio/music.mp3','../audio/music.mp3'))
mix=np.zeros((L,2));rng=np.random.default_rng(3)
exec(rest[rest.index("def lowpass"):rest.index("T=np.arange")]);T=np.arange(L)/sr
exec(rest[rest.index("fx=np.zeros"):rest.index("for t in(31.02")])
mix[:b(46)]=m[:b(46)];mix[b(46):b(54)]=m[b(8):b(16)];mix[b(54):]=m[b(32):b(32)+L-b(54)]
def filt(a,z,fc,g=1.2,fo=.05):
    global mix
    w=np.interp(T/B,[a-fo,a+fo,z-fo,z+fo],[0,1,1,0])[:,None];mix=mix*(1-w)+lowpass(mix,fc)*g*w
filt(8,13,650);filt(28.4,30,300,1.3);filt(38,40.75,380,1.3);filt(46,50,420);filt(50,53,1400,1.1)
gate=np.interp(T/B,[53.2,53.3,53.97,54],[1,0,0,1])[:,None];mix*=gate
def tone(f,d=.16,a=26):
    n=int(d*sr);t=np.arange(n)/sr;return (np.sin(2*np.pi*f*t)+.3*np.sin(4*np.pi*f*t))*np.exp(-t*a)
def riser(d,f0=200,f1=1400):
    n=int(d*sr);k=np.linspace(0,1,n);return (np.sin(2*np.pi*np.cumsum(f0*(f1/f0)**k)/sr)*.35+band(n,1500,9000)*.6)*k**2
def fall(d,f0=900,f1=140):return riser(d,f0,f1)[::1]
def key(t,g=1,f=185,p=0):put(t,thock(f),g,p);put(t,thock(f*.55,.14),g*.6,p)
# run: one key an eighth, climbing a pentatonic scale
pen=[0,2,4,7,9,12,14,16,19,21,24,26,28,31]
for i in range(14):key(i*B/2,.75,170+6*i,.4-i*.06);put(i*B/2,tone(330*2**(pen[i]/12)),.22,.4-i*.06)
put(7*B,slam(),.8);put(7*B+.05,fall(.44),.5)
for i in range(1,12):put((8+i*.5)*B,whoosh(.22),.26,.5 if i%2 else -.5)
for q in(14,22,30,38,46):key(q*B-.01,1.25,140);put(q*B,slam(),.55);put(q*B,whoosh(.3),.4);put(q*B-.42,pop(300),.35)
for q in(16,18,20):put(q*B-.1,whoosh(.32),.5);key(q*B,.9,210)
put(22.4*B,pop(500),.35);key(23*B,.9,230)
for i,q in enumerate([2,3,3.5,4,4.25,4.5,4.75,5,5.1,5.2,5.3,5.4,5.5]):key((22+q)*B,.9 if i<8 else .5,200+i*14);put((22+q)*B,pop(380+i*45),.34)
for i in range(11):put((28.25+i*.085)*B,thock(300-i*12,.05),.6,.7-i*.14)
for i,q in enumerate((.5,1,1.5)):put((30+q)*B,tone(260*2**(i*5/12),.28,9),.4)
for q in range(2,7):put((30+q)*B,slam(),1.35);put((30+q)*B,band(int(.3*sr),60,500)*np.exp(-np.arange(int(.3*sr))/sr*12),.6)
put(37*B,riser(B),.55)
put(40.2*B,whoosh(.4),.45);put(42.6*B,whoosh(.9),.5)
for i,q in enumerate((1,2,3)):put((46+q)*B,slam(),.7+.1*i);key((46+q)*B,1,150+30*i)
rr=np.random.default_rng(5)
for i in range(60):x=i/60;put((50+x*2.75+rr.random()*.1)*B,thock(170+90*rr.random(),.06),.42,x*1.2-.6)
put(53.2*B,riser(.8*B,300,900),.3)
key(54*B,1.7,120);put(54*B,slam(),1.1)
for i in range(7):key((56+i*.25)*B,1,180+12*(i%3),(i-3)/6);put((56+i*.25)*B,tone(440*2**([0,4,7,9,12,16,19][i]/12),.25,14),.25,(i-3)/6)
put(59.2*B,whoosh(.5),.4);put(61.4*B,whoosh(.5),.35)
for i in range(16):put((59.6+i*.22)*B,thock(210+8*i,.05),.25,i/10-.8)
exec(rest[rest.index("fx[:sr]+="):].replace('mix*.78+fx*.62','mix*.74+fx*.62').replace("'audio/mix.wav'","'mix.wav'"))
