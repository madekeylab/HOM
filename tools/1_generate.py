import sys,json,base64,urllib.request,urllib.error,os,concurrent.futures as cf
BASE=("Photorealistic studio portrait photograph of a fictional adult woman who does not exist. {who} "
"Framing: upright, centred, facing the camera straight on, eyes open looking directly into the lens, head level, mouth closed with a calm relaxed expression, "
"arms hanging naturally at her sides, cropped at the waist by the bottom edge of the frame; the whole head and all hair are inside the frame with a clear margin above; head about one quarter of the image height; eyes at about 27 percent from the top. "
"Tasteful editorial catalogue photography, neutral confident posture. Real skin texture with pores, natural asymmetry, minimal makeup, no retouched look. "
"Soft studio key light from upper left, gentle rim light, 85mm lens, everything in sharp focus. Cut out on a fully transparent background, clean hair edges, no props, no text, no logos.")
W=[
("01","She is 28, Korean, athletic build, dark brown hair in a neat low ponytail brought over one shoulder. She wears a sporty high-neck navy one-piece competition swimsuit with thin teal side panels."),
("02","She is 31, Brazilian, tan skin, freckles, long wavy sun-lightened brown hair loose over her shoulders. She wears a sporty coral-red surf bikini top with wide straps and full coverage and matching high-waisted bikini bottoms, like in a surf-brand catalogue."),
("03","She is 34, Scandinavian, fair skin, long wavy copper-red hair. She wears a classic long-sleeved red velvet Santa coat with white fluffy fur trim, a wide black belt, and a red Santa hat with white fur brim."),
("04","She is 38 years old, unmistakably a mature grown woman in her late thirties: defined cheekbones, faint smile lines and fine lines around the eyes, Korean, collarbone-length layered dark brown hair parted at the side, no fringe. She wears a preppy academy uniform as in an adult alumni reunion: buttoned navy blazer with gold buttons and a plain crest, grey knit vest, white shirt buttoned to the collar and a burgundy striped tie."),
("05","She is 36, Korean, black hair parted in the centre and tied in a low traditional chignon with a simple jade binyeo hairpin. She wears an elegant traditional hanbok: ivory jeogori jacket with a deep crimson ribbon and a jade-green high-waisted chima skirt."),
("06","She is 38, Black, deep brown skin, voluminous natural curly hair. She wears an elegant emerald satin evening gown with a modest boat neckline and long sleeves, and small gold earrings."),
("07","She is 41, Indian, long dark hair tied back smoothly. She wears an airline pilot captain uniform: crisp white shirt, black tie, black double-breasted jacket with four gold stripes on the cuffs, gold wings badge, no hat."),
("08","She is 30, Japanese, chin-length blunt bob dyed ash silver. She wears a black leather biker jacket with silver zips open over a plain white crew-neck t-shirt."),
("09","She is 45, French, short tousled chestnut hair with a few grey strands. She wears a chunky cream cable-knit turtleneck sweater and a loosely wrapped mustard wool scarf."),
("10","She is 33, mixed heritage, light brown skin, dark curly hair in a loose half-up style. She wears a white and orange astronaut space suit with a metal neck ring, blue mission patches without text, no helmet."),
]
def one(w):
    i,who=w; p=f"img/{i}.png"
    if os.path.exists(p): return i,"skip"
    r=urllib.request.Request("https://api.openai.com/v1/images/generations",json.dumps(dict(model="gpt-image-2.6-sunburst",size=os.environ.get("SZ","1536x2304"),quality="high",background="transparent",output_format="png",prompt=BASE.format(who=who))).encode(),{"Authorization":"Bearer "+os.environ["OPENAI_API_KEY"],"content-type":"application/json"})
    try:
        d=json.load(urllib.request.urlopen(r,timeout=400)); open(p,"wb").write(base64.b64decode(d["data"][0]["b64_json"])); return i,d.get("usage",{}).get("output_tokens")
    except urllib.error.HTTPError as e: return i,e.read()[:400]
only=sys.argv[1:]
with cf.ThreadPoolExecutor(5) as x:
    for r in x.map(one,[w for w in W if not only or w[0] in only]): print(r,flush=True)
