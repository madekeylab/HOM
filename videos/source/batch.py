import sys; from concurrent.futures import ThreadPoolExecutor
from gen import gen
ST=" Exactly the same character as the reference sheet: same face, mint-green hair, backwards black cap with green dorsal spikes, coral round blush, cream T-shirt with green dinosaur-skull graphic, black-and-cream striped arm sleeves, black cargo shorts, black platform boots, keycap earring, small green dino tail. Same glossy 2D anime fashion illustration style, crisp black ink outlines. Single figure only. No text, no border, no cast shadow."
T=" Isolated cutout on a fully transparent background."
P="1024x1536"; L="1536x1024"; Q="1024x1024"
KB="a compact 65% custom mechanical keyboard with cream keycaps, forest-green accent keys and a dark-green aluminium case"
S={
"shoulder":(P,T,"Extreme close-up portrait looking back over their shoulder at the viewer, head filling the top two thirds of the frame, slight head tilt, calm cool half-smile with closed lips, shoulder large in the foreground at the bottom. Cropped by left, right and bottom frame edges."),
"laughdown":(P,T,"Head and upper chest seen from a high foreshortened angle with the head thrown back in a huge joyful open-mouth laugh, eyes happily closed, face large and close to camera, arms spread out to both sides with fists. Symmetrical frontal composition, head at top, cropped at chest at the bottom edge."),
"reach":(P,T,"Dynamic wide-angle foreshortened shot from the waist up: reaching one arm straight at the camera, huge foreground open hand holding a single cream mechanical-keyboard keycap between the fingers, cheeky grin, other arm at the hip. Cropped at the waist at the bottom edge."),
"profile":(Q,T,"Head and neck bust in pure side profile facing LEFT, chin up, eyes closed, serene. Cropped at the collar at the bottom edge."),
"grin":(Q,T,"Head and neck bust, front view, huge toothy grin, hair bouncing. Cropped at the collar at the bottom edge."),
"popup":(P,T,"Front view bust from the chest up, wide eyes staring at camera, small closed-mouth smile, hair blowing upward as if just jumped up from below, both shoulders raised and arms going out of frame. Cropped at chest at the bottom edge."),
"star":(P,T,"Full body front view, star pose: both arms stretched perfectly horizontally to the sides with open palms, legs wide apart, chin up, bold confident look. Whole body head to boots visible with margins."),
"medium":(P,T,"Front view from hips up, low camera angle looking up at them, chin raised, cool expression with slightly parted lips, arms relaxed at the sides. Cropped at the hips at the bottom edge."),
"voguekb":(P,T,f"Front view from hips up, hugging {KB} diagonally across the chest with both arms, keys facing the viewer, intense fashion stare. Cropped at hips at the bottom edge."),
"vogue":(P,T,"Front view from hips up, voguing dance pose: forearms crossed in front of the chest with both flat hands rising vertically to frame the face left and right, intense stare. Cropped at hips at the bottom edge."),
"stand":(P,T,"Front view from knees up, standing with one hand on hip and the other arm relaxed, slight contrapposto, head tilted, teasing look. Cropped at the knees at the bottom edge."),
"side":(P,T,"Standing still in pure side profile facing LEFT, from the knees up, head slightly lowered, eyes closed, arms hanging down, melancholic. Cropped at knees at the bottom edge."),
"walkA":(P,T,"Full body, front view, confident runway catwalk walking straight toward the camera, chin up; their RIGHT leg (viewer's left) is forward planted on the ground, the other leg lifted behind, arms swinging. Whole body head to boots visible."),
"walkB":(P,T,"Full body, front view, confident runway catwalk walking straight toward the camera, chin up; their LEFT leg (viewer's right) is forward planted on the ground, the other leg lifted behind, arms swinging opposite. Whole body head to boots visible."),
"face":(P,T,"Extreme frontal close-up of the face filling the frame, staring wide-eyed at the camera, lips slightly parted in a small smile, symmetrical. Hair and cap cropped by frame edges, shoulders at the bottom."),
"push":(P,T,f"Wide-angle foreshortened shot from the waist up: thrusting {KB} straight at the camera with both hands, the keyboard huge in the lower foreground with keys facing the viewer, grinning face behind it. Cropped at waist at the bottom edge."),
"grab":(P,T,"Full body, leaning to the viewer's right, both arms stretched out to the viewer's right as if grabbing the edge of a door to pull it shut, playful smirk, looking at the viewer. Whole body visible head to boots."),
"neck":(P,T,"Close-up portrait from chest up, body turned three quarters away to the left, head tilted back with chin up and face toward upper left, eyes glancing sideways down at the viewer, lips slightly parted, long elegant neck, keycap earring clearly visible. Cropped by bottom and right frame edges."),
"tilt":(P,T,"View from chest up with the head thrown fully back so we mostly see the throat and the underside of the chin, closed eyes, hair and the cap spikes flying, symmetrical frontal. Cropped at the chest at the bottom edge."),
"whirl":(P,T,"Close shot from chest up whipping the head around toward the camera, hair strands flying sideways across the face, one eye visible, body leaning. Cropped at the chest at the bottom edge."),
"glance":(P,T,"From the hips up, body turned three quarters to the right, looking over the shoulder at the viewer with a cool pout, one hand on the hip. Cropped at hips at the bottom edge."),
"beckon":(P,T,"From the thighs up, body turned three quarters to the right, smiling sideways at the viewer, one hand raised palm-up with curled fingers in a come-here beckoning gesture. Cropped at thighs at the bottom edge."),
"robot":(P,T,"Front view from knees up, robot dance pose: elbows raised level with the shoulders, both forearms hanging straight down at right angles with fists, legs wide apart, chin up. Cropped at knees at the bottom edge."),
"ear":(P," Full-bleed image.","Extreme macro close-up of the ear in side view with the dangling keycap earring made from one big glossy cream mechanical-keyboard keycap with a small engraved dinosaur icon, hanging large in the centre, mint and dark-green hair strands around it, whole picture tinted in dark violet night light, full-bleed, no empty background."),
"eye":(P," Full-bleed image.","Extreme macro close-up of one emerald eye looking at the viewer on the right side, nose and a sly smiling corner of the mouth at the lower left, coral blush on the cheek, mint hair strands over the brow, full-bleed skin and hair, bright light, no empty background."),
}
if __name__=="__main__":
    names=sys.argv[1:] or list(S)
    with ThreadPoolExecutor(8) as ex:
        for r in ex.map(lambda n:gen(n,S[n][0],"transparent" if S[n][1]==T else "opaque","medium",S[n][2]+ST+S[n][1],["img/sheet.png"]),names): print(r,flush=True)
