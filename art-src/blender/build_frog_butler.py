# TADWELL, THE FROG BUTLER: blender -b --threads 4 --python art-src/blender/build_frog_butler.py -- <full path>/client/src/assets/models/frog-butler.glb
# (Blender 5.3) Input: the Meshy model of 28 Dec, already cut to 4000 triangles (on the owner's desktop, not in the repo). Shape and colours untouched:
# only the size (1.2 dolls), the middle on the cell, lower metal (the game has no reflections: metal turns dark) and smaller relief and gloss pictures.
import bpy,sys,os,numpy as np
from mathutils import Matrix as Mx
OUT=sys.argv[sys.argv.index('--')+1]
HIGH=1.6             # cells = 1.2 dolls
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath='C:/Users/ajren/Desktop/meshy/kikker-28dec/kikker-meshy-telefoon.glb')
o=[o for o in bpy.data.objects if o.type=='MESH'][0];me=o.data;M=o.matrix_world.copy();o.parent=None;me.transform(M);o.matrix_world=Mx()
b=np.array([v.co for v in me.vertices]);lo,hi=b.min(0),b.max(0);k=HIGH/(hi[2]-lo[2])
me.transform(Mx.Scale(k,4)@Mx.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2])))
b=np.array([v.co for v in me.vertices]);print('TRIS',sum(len(p.vertices)-2 for p in me.polygons),'size w d h',(b.max(0)-b.min(0)).round(2))
m=me.materials[0];m.name=o.name=me.name='frogButler';m.use_backface_culling=True;nt=m.node_tree
bs=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]
def src(s):
    n=s.links[0].from_node
    while n.type!='TEX_IMAGE':n=[i for i in n.inputs if i.links][0].links[0].from_node
    return n
def put(name,node,size,f=None):
    i=node.image;w,h=i.size;a=np.array(i.pixels[:],'f').reshape(h,w,4)
    if f:f(a)
    n=bpy.data.images.new(name,w,h);n.colorspace_settings.name=i.colorspace_settings.name;n.pixels.foreach_set(a.ravel());n.scale(size,size);n.pack();node.image=n
def gloss(a):
    print('metal before',a[...,2].max().round(2));a[...,1]=np.maximum(a[...,1],.36);a[...,2]*=.3
put('coat',src(bs.inputs['Base Color']),1024)
put('relief',src(bs.inputs['Normal']),512)
put('gloss',src(bs.inputs['Roughness']),256,gloss)
for x in list(bpy.data.objects):
    if x!=o:bpy.data.objects.remove(x)
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_image_format='WEBP',export_image_quality=82,export_tangents=False,export_animations=False,export_yup=True)
print('KB',os.path.getsize(OUT)/1024)
