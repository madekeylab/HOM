from gen import gen
from concurrent.futures import ThreadPoolExecutor
K="Edit this image: keep the exact same pose, framing, position, scale, line art, colours and transparent background. Change only: "
V=[("shoulder","shoulder_smile","the mouth becomes a big toothy grin and the eyes narrow happily."),
("neck","neck_blink","the eyes are closed."),("neck","neck_smirk","the lips close into a sly smirk."),
("face","face_wink","one eye (viewer's left) winks closed and the mouth becomes a playful grin with a small fang."),
("popup","popup_cool","the hair and cap settle down flat, eyebrows lowered into an intense confident smirk."),
("star","star_low","the head looks straight at the viewer grinning."),
("eye","eye_closed","the eye is closed.")]
def f(v):
    a,b,p=v
    return gen(b,"1024x1536","opaque" if a=="eye" else "transparent","medium",K.replace(" and transparent background","") +p if a=="eye" else K+p,[f"img/{a}.png"])
with ThreadPoolExecutor(7) as ex:
    for r in ex.map(f,V): print(r,flush=True)
