import sys
from concurrent.futures import ThreadPoolExecutor
from gen import gen; from st import ST,T,KB
P="1024x1536";L="1536x1024";Q="1024x1024"
W=" Whole body visible head to boots with margins, nothing cropped."
S={
"runA":(Q,"Full body side view sprinting to the RIGHT, big stretched leap stride, both boots off the ground, front leg forward and back leg far behind, arms pumping, excited open-mouth grin, hair and tail streaming back."+W),
"runB":(Q,"Full body side view sprinting to the RIGHT, passing position of the run cycle: one boot planted on the ground directly under the body, the other knee bent and lifted high next to it, body leaning forward, arms bent close to the body, excited grin, hair and tail streaming back."+W),
"fall":(P,"Full body skydiving freefall seen from slightly above, belly down facing the camera, arms and legs spread out, strong foreshortening with the head close to the camera and boots far away and small, hair and T-shirt blown upward, thrilled shocked open-mouth expression."+W),
"land":(Q,"Full body superhero landing pose, front three-quarter view, one knee and one fist on the ground, other arm swung back, looking up at the camera with a cocky grin, tail raised."+W),
"kaijuA":(P,"Full body seen from a dramatic very low worm's-eye angle as a towering giant monster, huge boots close to the camera at the bottom, small head at the top, playfully roaring with open mouth and tiny fangs, both hands raised like dinosaur claws, right boot stomping."+W),
"kaijuB":(P,"Full body seen from a dramatic very low worm's-eye angle as a towering giant monster, huge boots close to the camera at the bottom, small head at the top, mischievous closed-eye laugh, holding one giant cream keycap above the head with both hands, left boot stomping."+W),
"surf":(Q,"Full body side three-quarter view in a surfing stance facing RIGHT, knees bent wide, arms out for balance, hair and tail blown back, joyful grin. NO board, nothing under the boots."+W),
"float":(Q,"Full body floating weightless in zero gravity, curled and tumbling relaxed, upside-down tilt, limbs loose, hair floating, delighted wonder on the face."+W),
"lean":(L,"Upper body front view leaning forward with both forearms folded flat on an invisible table edge at the bottom of the frame, chin resting on the arms, looking at the viewer with a proud happy smile. The bottom edge is cut cleanly flat under the forearms. No table, no object."),
"leanB":(L,"Upper body front view popping up with both palms pressed on an invisible table edge at the bottom of the frame, shoulders up, huge excited open-mouth grin looking down at something below. The bottom edge is cut cleanly flat under the hands. No table, no object."),
"dj":(P,f"From the hips up as a DJ: big coral headphones over the cap, one hand on a headphone, the other hand scratching {KB} like a turntable in front of them, cool grin. Cropped at hips at the bottom edge."),
"builder":(P,f"From the hips up as a keyboard builder: clear safety goggles on the forehead, forest-green apron over the T-shirt, soldering iron raised in one hand with a tiny spark, holding a green circuit board in the other hand, focused proud smirk. Cropped at hips at the bottom edge."),
"gamer":(P,f"From the hips up as an intense gamer: black headset with coral mic, leaning forward hammering {KB} in the lower foreground with both hands, teeth gritted, eyes blazing. Cropped at hips at the bottom edge."),
"painter":(P,"From the hips up as an artist: coral paint smudges on the cheek, holding a big dripping coral paintbrush in one hand and a giant cream keycap half painted green in the other hand, tongue out in concentration. Cropped at hips at the bottom edge."),
}
if __name__=="__main__":
    n=sys.argv[1:] or list(S)
    with ThreadPoolExecutor(14) as ex:
        for r in ex.map(lambda k:gen(k,S[k][0],"transparent","medium",S[k][1]+ST+T,["../img/sheet.png"]),n): print(r,flush=True)
