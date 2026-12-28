# THE STONE DRAGON: blender -b --threads 4 --python art-src/blender/build_dragon_statue.py -- 4000 <full path>/client/src/assets/models/dragon-statue.glb
# (Blender 5.3) Input: the Meshy remesh of 28 Dec (13 MB, on the owner's desktop, not in the repo).
# Meshy remesh (6000) -> game GLB: flame off, tongue closed, stone recoloured to the sheet, textures small, origin on the floor. Shape untouched.
import bpy,bmesh,sys,colorsys,numpy as np
from mathutils import Vector
N,OUT=sys.argv[sys.argv.index('--')+1:][:2];N=int(N)
HIGH=2.64            # cells without the fire = 2.0 dolls
D='C:/Users/ajren/Desktop/meshy/draak-28dec/'
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=D+'draak-meshy-6000.glb')
o=[o for o in bpy.data.objects if o.type=='MESH'][0];me=o.data
def arr(n):
    i=bpy.data.images[n];w,h=i.size;return np.array(i.pixels[:],'f').reshape(h,w,4)
T=arr('Image_0');NM=arr('Image_1');R=arr('Image_2')
bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bm.faces.ensure_lookup_table();uv=bm.loops.layers.uv.active
W=np.array([[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]])
def hsv(f):
    x=((W@np.array([l[uv].uv for l in f.loops]))*2048).astype(int)%2048;return colorsys.rgb_to_hsv(*T[x[:,1],x[:,0],:3].mean(0))
# ---- flame: grown from its tip over yellow-orange faces
H=[hsv(f) for f in bm.faces]
fire=lambda f:(.055 if f.calc_center_median().z<.52 else .02)<H[f.index][0]<.22 and H[f.index][1]>.2 and H[f.index][2]>.55 and f.calc_center_median().z>.42 and f.calc_center_median().y<0
top=max(bm.faces,key=lambda f:f.calc_center_median().z);S={top};st=[top]
while st:
    f=st.pop()
    for e in f.edges:
        for g in e.link_faces:
            if g not in S and (fire(g) or g.calc_center_median().z>.68):S.add(g);st.append(g)
lo=[f.calc_center_median() for f in S];print('flame faces',len(S),'low',min(p.z for p in lo))
root=min(lo,key=lambda p:p.z).copy()
rim={v for f in S for v in f.verts if any(g not in S for g in v.link_faces)}
red=[f for f in bm.faces if f not in S and (H[f.index][0]<.05 or H[f.index][0]>.94) and H[f.index][1]>.45 and f.calc_center_median().z>.42]
tongue=max(red,key=lambda f:H[f.index][2]);TU=np.mean([l[uv].uv for l in tongue.loops],0);print('mouth faces',len(red),'tongue hsv',H[tongue.index])
HF={f:H[f.index] for f in bm.faces if f not in S}
bmesh.ops.delete(bm,geom=list(S),context='FACES')
for _ in range(4):   # shreds left on the rim
    x=[f for f in bm.faces if sum(e.is_boundary for e in f.edges)>1]
    if not x:break
    print('shreds',len(x));bmesh.ops.delete(bm,geom=x,context='FACES')
holes=[e for e in bm.edges if e.is_boundary];print('rim edges',len(holes))
new=bmesh.ops.holes_fill(bm,edges=holes,sides=0)['faces']
new=bmesh.ops.triangulate(bm,faces=new)['faces'];print('cap faces',len(new),'still open',sum(not e.is_manifold for e in bm.edges))
# every new or still yellow face takes the colour of the nearest red mouth face
HF={f:h for f,h in HF.items() if f.is_valid}
reds=[(f.calc_center_median(),np.mean([l[uv].uv for l in f.loops],0)) for f,h in HF.items() if (h[0]<.04 or h[0]>.94) and h[1]>.5 and f.calc_center_median().z>.4 and f.calc_center_median().y<-.1]
cv={v for f in new for v in f.verts}
near=[f for f,h in HF.items() if .045<h[0]<.22 and h[1]>.3 and f.calc_center_median().y<-.12 and f.calc_center_median().z>.4 and any(v in cv for v in f.verts)]
def wash(f):      # yellow glow baked beside the flame root: those texels take the face's own other colour
    a=np.array([l[uv].uv for l in f.loops])*2048;lo=np.floor(a.min(0)).astype(int)-6;hi=np.ceil(a.max(0)).astype(int)+6
    if (hi-lo).max()>400:return 0
    gx,gy=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1]));M=np.array([[*a[0],1],[*a[1],1],[*a[2],1]]).T
    if abs(np.linalg.det(M))<1:return 0
    b=np.linalg.solve(M,np.stack([gx.ravel(),gy.ravel(),np.ones(gx.size)]));e=6/max(1,np.sqrt(abs(np.linalg.det(M))));i=b.min(0)>-e
    X,Y=gx.ravel()[i]%2048,gy.ravel()[i]%2048;c=T[Y,X,:3];mx=c.max(1);mn=c.min(1);d=np.maximum(mx-mn,1e-4)
    y=(c[:,0]>=c[:,1])&(c[:,1]>c[:,2])&((c[:,1]-c[:,2])/d>.28)&(d/mx>.28)
    if y.all() or not y.any():return 0
    T[Y[y],X[y],:3]=(84/255,84/255,96/255) if HF[f][1]<.3 else np.median(c[~y],0);return int(y.sum())
print('washed',sum(wash(f) for f in HF if f not in near and any(v in cv for v in f.verts)))
print('red',len(reds),'yellow left',len(near))
for f in new+near:
    f.smooth=True;q=f.calc_center_median();u=min(reds,key=lambda r:(r[0]-q).length)[1]
    for l in f.loops:l[uv].uv=u
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
# ---- floor side nobody sees
z0=min(v.co.z for v in bm.verts);und=[f for f in bm.faces if f.normal.z<-.9 and f.calc_center_median().z<z0+.01];bmesh.ops.delete(bm,geom=und,context='FACES');print('underside',len(und))
bm.to_mesh(me);bm.free()
if 'custom_normal' in me.attributes:me.attributes.remove(me.attributes['custom_normal'])
me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
bpy.context.view_layer.objects.active=o;o.select_set(True)
n=len(me.polygons)
if n>N:
    m=o.modifiers.new('d','DECIMATE');m.ratio=N/n;m.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
z=[v.co.z for v in me.vertices];x=[v.co.x for v in me.vertices if v.co.z<min(z)+.05];y=[v.co.y for v in me.vertices if v.co.z<min(z)+.05]
k=HIGH/(max(z)-min(z));c=Vector(((min(x)+max(x))/2,(min(y)+max(y))/2,min(z)))
for v in me.vertices:v.co=(v.co-c)*k
b=np.array([v.co for v in me.vertices]);print('TRIS',len(me.polygons),'size w d h',(b.max(0)-b.min(0)).round(2),'fire point (three x,y,z)',[round(q,3) for q in ((root.x-c.x)*k,(root.z-c.z)*k,-(root.y-c.y)*k)])
# ---- colours: only the grey texels (stone and belly) move to the sheet's hue; gold, cloth, mouth stay
rgb=T[...,:3];mx=rgb.max(-1);mn=rgb.min(-1);sat=(mx-mn)/np.maximum(mx,1e-4);cool=rgb[...,2]-rgb[...,0]
w=np.clip((.30-sat)/.10,0,1)*np.clip((cool+.06)/.05,0,1)
bel=np.clip((mx-.42)/.10,0,1)[...,None]
mul=1.2*np.array([1.02,.94,.885])*(1-bel)+1.1*np.array([1.10,1.0,.95])*bel   # 1.2: the game's light is darker than the sheet's studio
T[...,:3]=np.clip(rgb*(1+(mul-1)*w[...,None]),0,1)
red=np.clip((rgb[...,0]/np.maximum(rgb[...,1],1e-4)-1.8)/.4,0,1)*np.clip((rgb[...,2]/np.maximum(rgb[...,1],1e-4)-.85)/.15,0,1)
T[...,:3]=np.clip(T[...,:3]*(1+.2*red[...,None]),0,1)   # cloth: the same help against the darker light
# ---- one roughness for stone, one for gold (the game has no reflections: metal stays low, or gold turns dark)
met=R[...,2];g=np.clip(met/.5,0,1);R[...,0]=1;R[...,1]=.86*(1-g)+.36*g;R[...,2]=.3*g
def put(name,a,size,cs):
    i=bpy.data.images.new(name,a.shape[1],a.shape[0]);i.colorspace_settings.name=cs;i.pixels.foreach_set(a.astype('f').ravel());i.scale(size,size);i.pack();return i
nt=me.materials[0].node_tree;me.materials[0].name='dragonStatue'
for q in nt.nodes:
    if q.type=='TEX_IMAGE':
        q.image={'Image_0':lambda:put('stone',T,1024,'sRGB'),'Image_1':lambda:put('relief',NM,512,'Non-Color'),'Image_2':lambda:put('gloss',R,256,'Non-Color')}[q.image.name]()
me.materials[0].use_backface_culling=True;o.name=me.name='dragonStatue'
e=bpy.data.objects.new('fire',None);bpy.context.scene.collection.objects.link(e);e.location=((root.x-c.x)*k,(root.y-c.y)*k,(root.z-c.z)*k)
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_image_format='WEBP',export_image_quality=82,export_tangents=False,export_animations=False,export_yup=True)
import os;print('KB',os.path.getsize(OUT)/1024)
