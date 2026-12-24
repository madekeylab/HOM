"""Export the MADEKEY keyboard to a web GLB with one node per key: export_keyboard.py OUT.glb (needs KB_FONT)"""
import sys, os
here = os.path.dirname(os.path.abspath(__file__)); kb = os.path.join(here, '../../keyboard-ad'); sys.path.insert(0, kb)
out = os.path.abspath(sys.argv[1])
code = open(kb+'/scene.py').read().split('# --- light\n')[0].replace('c.extrude = .003', 'c.extrude = 0; c.resolution_u = 2').replace('c.extrude = .006', 'c.extrude = 0; c.resolution_u = 4').replace('hgt = 1.12, [.52, .47, .44, .45, .45][r]; n = 6', 'hgt = 1.12, [.52, .47, .44, .45, .45][r]; n = 4')
exec(compile(code, 'scene.py', 'exec'))
L = lambda s: [('Key'+c) if c.isalpha() else c for c in s]
codes = ['Escape', *[f'F{i}' for i in range(1, 13)], 'Backquote', *[f'Digit{i}' for i in '1234567890'], 'Minus', 'Equal', 'Backspace', 'Tab', *L('QWERTYUIOP'), 'BracketLeft', 'BracketRight', 'Backslash',
 'CapsLock', *L('ASDFGHJKL'), 'Semicolon', 'Quote', 'Enter', 'ShiftLeft', *L('ZXCVBNM'), 'Comma', 'Period', 'Slash', 'ShiftRight', 'ControlLeft', 'MetaLeft', 'AltLeft', 'Space', 'AltRight', 'MetaRight', 'Fn', 'ControlRight',
 'PrintScreen', 'ScrollLock', 'Pause', 'Insert', 'Home', 'PageUp', 'Delete', 'End', 'PageDown', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'NumLock', 'NumpadDivide', 'NumpadMultiply', 'NumpadSubtract',
 *[f'Numpad{i}' for i in '7894561230'], 'NumpadDecimal', 'NumpadAdd', 'NumpadEnter']
assert len(codes) == 104
def empty(n, parent=None):
    o = bpy.data.objects.new(n, None); sc.collection.objects.link(o); o.parent = parent; return o
root = empty('keyboard'); root.scale = (.01905,)*3; hold = {k: empty('layer_'+k, root) for k in T.LAYERS}
i = -1; cur = None
for k, items in parts.items():
    for ob, z, u in items:
        if k == 'caps':
            if ob.name.startswith('cap'): i += 1; cur = ob; ob.name = 'key_'+codes[i]; ob.parent = hold[k]
            else: ob.parent = cur; ob.matrix_parent_inverse.identity(); ob.location = (ob.location.x-cur.location.x, ob.location.y-cur.location.y, ob.location.z-cur.location.z+.004)
        else:
            if k == 'switch': ob.modifiers.clear()
            ob.parent = hold[k]
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True, export_texcoords=False, export_animations=False, export_cameras=False, export_lights=False)
print('keys', i+1, os.path.getsize(out)//1024, 'KB')
