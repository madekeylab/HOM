from gen import gen; from batch import ST,T,KB
from concurrent.futures import ThreadPoolExecutor
J=[("fullkb",f"Full body front view, standing with feet apart, one arm hugging {KB} against the side with keys visible, other hand making a peace sign next to the face, cheerful grin. Whole body head to boots visible with margins."+ST+T,["img/sheet.png"]),
("walkC","Redraw this exact character at the same size and position, same style, transparent background, but at the OPPOSITE step of the walk cycle: now the leg on the viewer's LEFT side is the front leg, straight and planted forward with a large boot sole, and the leg on the viewer's RIGHT side is bent behind with the boot lifted off the ground, smaller. Arms swing the opposite way. Torso, head, shirt graphic and face unchanged.",["img/walkA.png","img/sheet.png"])]
with ThreadPoolExecutor(2) as ex:
    for r in ex.map(lambda j:gen(j[0],"1024x1536","transparent","medium",j[1],j[2]),J): print(r)
