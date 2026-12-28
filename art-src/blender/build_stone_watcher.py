# THE STONE WATCHER, boss of the crypt (28 Dec). blender -b -P build_stone_watcher.py -- <rig.glb> <loop.glb> <out.blend> <out.glb>
# then: node art-src/blender/pack_stone_watcher.mjs <out.glb> client/src/assets/models/stone-watcher.glb  (merges, quantizes, 900 -> about 400 KB)
# rig.glb and loop.glb are Meshy's (Desktop/meshy/wachter2-28dec/proef-en-scripts/glb, too big for the repo).
# Watcher 2: Meshy body + skeleton; own cloak, rags and basket with swinging bones; own idle, slam, sweep. Units: % of body height.
import bpy, sys, math, random
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
rigf,loopf,outb,outg=sys.argv[sys.argv.index('--')+1:][:4]; random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.fps=30; pre='mixamorig:'
def imp(f):
    old=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new=[o for o in bpy.data.objects if o not in old]
    a=next(o for o in new if o.type=='ARMATURE'); m=next(o for o in new if o.type=='MESH' and any(q.type=='ARMATURE' for q in o.modifiers))
    for o in new:
        if o not in(a,m): bpy.data.objects.remove(o)
    return a,m
arm,ob=imp(rigf); me=ob.data
if arm.animation_data: arm.animation_data_clear()
for b in arm.pose.bones: b.matrix_basis.identity(); b.rotation_mode='QUATERNION'
bpy.context.view_layer.update()
P=[ob.matrix_world@v.co for v in me.vertices]; H=max(p.z for p in P); U=H/100
smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
# --- skin: the body blocks go to the spine, arms, legs and head keep Meshy's weights
gi={g.index:g.name for g in ob.vertex_groups}; W=[]
for v,p in zip(me.vertices,P):
    x,y,z=p/U; w={}
    for g in v.groups:
        n=gi[g.group].split(':')[-1]; n='Head' if n in('headfront','HeadTop_End','Neck') else n; w[n]=w.get(n,0)+g.weight
    t=sum(w.values()) or 1; w={k:q/t for k,q in w.items()}
    k=smooth(29,19,abs(x))*smooth(43,51,z)
    if w.get('Head',0)>.5 and z>66 and abs(x)<16 and y<14: k=0; w={'Head':1}
    r={a:q*(1-k) for a,q in w.items()}; r['Spine']=r.get('Spine',0)+k; W.append(r)
def setw(o,W):
    o.vertex_groups.clear(); G={}
    for i,w in enumerate(W):
        for n,q in w.items():
            if q>.01:
                if n not in G: G[n]=o.vertex_groups.new(name=n if n.startswith(('mand','doek')) else pre+n)
                G[n].add([i],q,'REPLACE')
setw(ob,W)
bvh=BVHTree.FromPolygons([p/U for p in P],[tuple(p.vertices) for p in me.polygons])
def ray(o,d,default):
    h=bvh.ray_cast(Vector(o),Vector(d)); return h[0] if h[0] else default
# --- cloth and basket geometry
def mat(n,c,r=.9):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*[(q/255)**2.2 for q in c],1); b.inputs['Roughness'].default_value=r; return m
BL=[mat('doek1',(80,102,131)),mat('doek2',(74,95,123)),mat('doek3',(87,109,138))]; HOUT=[mat('hout1',(176,166,150)),mat('hout2',(158,148,134))]; TOUW=mat('touw',(190,174,148)); RAND=mat('rand',(204,195,180))
def mesh(n,vs,fs,ws,mats,mi,thick=0):
    m=bpy.data.meshes.new(n); m.from_pydata([v*U for v in vs],[],fs); o=bpy.data.objects.new(n,m); sc.collection.objects.link(o)
    for q in mats: m.materials.append(q)
    for p,i in zip(m.polygons,mi): p.material_index=i
    setw(o,ws)
    if thick:
        s=o.modifiers.new('s','SOLIDIFY'); s.thickness=thick*U; s.offset=0
        bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='s')
    return o
parts=[]; bones=[]   # bones: name,parent,head,tail
# back cloak: 5 strips that share the top and hang loose lower down, 3 bones each
NC=5; LEN=[30,20,13,18,28]; zs=[84,76,66,56]; ZT=50
xs=lambda c,z:(c-NC/2)*(9.4+(84-z)*.035)
def yb(x,z,prev):
    h=ray((x,60,z),(0,-1,0),None); y=(h.y+2.6) if h and h.y>0 else -99
    return max(y,prev-1.2)
vs=[];fs=[];ws=[];mi=[];strip=[]
for c in range(NC):
    zt=[84,75,66,57,48,LEN[c]+12,LEN[c]+4]; base=len(vs); mid=[]; pr=[6,6]
    for k,z in enumerate(zt):
        gap=max(0,k-3)*.55; xl,xr=xs(c,z)+gap,xs(c+1,z)-gap
        pr=[yb(max(-24,min(24,xl)),z,pr[0]),yb(max(-24,min(24,xr)),z,pr[1])]
        bow=[(random.random()-.5)*1.2+(1.1 if q==0 and k>2 else 0) for q in(0,1)]
        L=Vector((xl,pr[0]+(bow[0] if 0<c else 0)*(k>3),z)); R=Vector((xr,pr[1]+bow[1]*(k>3),z)); M=(L+R)/2+Vector((0,1.6+(k>2)*.8,0)); vs+=[L,M,R]; mid.append(M)
    tip=Vector((xs(c+.5+(random.random()-.5)*.4,20),mid[-1].y+.5,LEN[c]-5)); vs.append(tip); mid.append(tip)
    for k in range(6):
        a=base+3*k; fs+=[(a,a+1,a+4,a+3),(a+1,a+2,a+5,a+4)]; mi+=[c%2,2 if c%2 else 0]
    a=base+18; fs+=[(a,a+1,a+3),(a+1,a+2,a+3)]; mi+=[1,0]
    j=[mid[1],mid[3],mid[5],mid[7]]; n=[f'doek{c}_{q}' for q in range(3)]
    for q in range(3): bones.append((n[q],'Spine' if q==0 else n[q-1],j[q],j[q+1]))
    strip.append(n)
    for k in range(7):
        w=[{'Spine':1},{'Spine':.8,n[0]:.2},{n[0]:1},{n[0]:.5,n[1]:.5},{n[1]:1},{n[1]:.4,n[2]:.6},{n[2]:1}][k]; ws+=[w]*3
    ws.append({n[2]:1})
# neighbours move together at the top: same weights for touching edges
for c in range(NC-1):
    for k in range(4):
        a,b=c*22+3*k+2,(c+1)*22+3*k; m=(vs[a]+vs[b])/2; vs[a]=m.copy(); vs[b]=m.copy(); w={}
        for q in(ws[a],ws[b]):
            for n,v in q.items(): w[n]=w.get(n,0)+v/2
        ws[a]=w; ws[b]=w
parts.append(mesh('mantel',vs,fs,ws,BL,mi,1.1))
# pointed shawl over the back
vs=[];fs=[];mi=[]
cols=[-25,-17,-8.5,0,8.5,17,25]; 
for x in cols:
    low=50+abs(x)*.75; pr=0; h=ray((x*.8,9,130),(0,0,-1),None); vs.append(Vector((x*.8,5 if abs(x)<10 else 7,(h.z if h else 88)+2)))
    h=ray((x*.93,17,130),(0,0,-1),None); vs.append(Vector((x*.93,17.5,(h.z if h and h.z>70 else 86)+2.2)))
    for t in(.12,.4,.7,1):
        z=86-abs(x)*.1+(low-86)*t; pr=yb(x*.97,z,pr); vs.append(Vector((x,pr+2.6+(.8 if abs(x)in(0,17) else 0),z)))
for i in range(len(cols)-1):
    for k in range(5): a=i*6+k; fs.append((a,a+1,a+7,a+6)); mi.append(2 if i%2 else 0)
parts.append(mesh('sjaal',vs,fs,[{'Spine':1}]*len(vs),BL,mi,1.2))
# rags over the shoulder blocks: take the weights of the stone under them
vs=[];fs=[];mi=[];ws=[]
def near(p):
    h=bvh.find_nearest(p); f=me.polygons[h[2]]; w={}
    for i in f.vertices:
        for n,q in W[i].items(): w[n]=w.get(n,0)+q/len(f.vertices)
    return w
for s in(1,-1):
    for j,(y0,out,drop) in enumerate(((-9,33,13),(-2,37,16),(6,35,12),(13,31,15))):
        a=len(vs); pz=90
        for k,x in enumerate((13,20,27,out-1)):
            for y in(y0-4+k*.3,y0+4-k*.3):
                h=ray((s*x,y,120),(0,0,-1),None); z=h.z+1.6 if h and h.z>60 else pz-3; pz=z; q=Vector((s*x,y,z)); vs.append(q); ws.append(near(q))
        q=Vector((s*(out+3),y0,pz-drop)); vs.append(q); ws.append(ws[-1])
        for k in range(3): fs.append((a+2*k,a+2*k+1,a+2*k+3,a+2*k+2)); mi.append((j+k)%3)
        fs.append((a+6,a+7,a+8)); mi.append((j+1)%3)
parts.append(mesh('lappen',vs,fs,ws,BL,mi,1.1))
# basket on two ropes from the bone pegs
peg=ray((21.5,-60,74),(0,1,0),Vector((21.5,-20,74))); py=peg.y-1.5; by=min(py-5,ray((0,-60,50),(0,1,0),Vector((0,-15,50))).y-9); print('INFO peg',peg,'basket y',by)
vs=[];fs=[];mi=[]
def ringm(z,rx,ry): 
    b=len(vs)
    for q in range(10): t=2*math.pi*(q+.5)/10; vs.append(Vector((rx*math.cos(t),by+ry*math.sin(t),z)))
    return b
def link(a,b,m0,m1):
    for q in range(10): fs.append((a+q,a+(q+1)%10,b+(q+1)%10,b+q)); mi.append(m0 if q%2 else m1)
a=ringm(37,10,6.5); b=ringm(47,13,8.6); c=ringm(47,14.2,9.6); d=ringm(50.5,14.8,10); e=ringm(50.5,12.4,7.8); f=ringm(46,11.6,7.2)
fs.append(tuple(range(a,a+10))[::-1]); mi.append(0); link(a,b,0,1); link(b,c,3,3); link(c,d,3,3); link(d,e,3,3); link(e,f,1,1); fs.append(tuple(range(f,f+10))); mi.append(4)
for s in(1,-1):   # twisted rope: 4-sided, turning
    A=Vector((s*21.5,py,75)); B=Vector((s*13,by,50)); pr=None
    for k in range(9):
        c=A.lerp(B,k/8); r=1.35+(k%2)*.35; i=len(vs)
        for q in range(4): t=math.pi/2*q+k*.6; vs.append(c+Vector((r*math.cos(t),r*math.sin(t),0)))
        if pr is not None:
            for q in range(4): fs.append((pr+q,pr+(q+1)%4,i+(q+1)%4,i+q)); mi.append(2)
        pr=i
i=len(vs)    # cloth over the rim
for x,y,z in((-3,by+2,51.5),(9,by+2,51.8),(-4,by-10.6,51.6),(9,by-10.2,51.4),(-2,by-11.6,45),(8,by-11,44),(4.5,by-11.8,37)): vs.append(Vector((x,y,z)))
fs+=[(i,i+1,i+3,i+2),(i+2,i+3,i+5,i+4),(i+4,i+5,i+6)]; mi+=[5,6,5]
bones.append(('mand','Spine',Vector((0,py,75)),Vector((0,by,44))))
parts.append(mesh('mand',vs,fs,[{'mand':1}]*len(vs),[HOUT[0],HOUT[1],TOUW,RAND,BL[1],BL[2],BL[0]],mi))
# --- extra bones, one armature
bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT'); inv=arm.matrix_world.inverted()
for n,p,h,t in bones:
    e=arm.data.edit_bones.new(n); e.head=inv@(h*U); e.tail=inv@(t*U); e.parent=arm.data.edit_bones[p if p.startswith('doek') else pre+p]
bpy.ops.object.mode_set(mode='OBJECT')
for o in parts:
    o.parent=arm; m=o.modifiers.new('a','ARMATURE'); m.object=arm
for b in arm.pose.bones: b.rotation_mode='QUATERNION'
bpy.context.view_layer.update()
# --- poses
PB=lambda n:arm.pose.bones[pre+n]
def rot(n,axis,deg):
    if abs(deg)<1e-4: return
    b=PB(n); h=b.head.copy(); b.matrix=Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,axis)@Matrix.Translation(-h)@b.matrix; bpy.context.view_layer.update()
ik=[]
for s in('Left','Right'):
    t=bpy.data.objects.new('ik'+s,None); sc.collection.objects.link(t); t.location=arm.matrix_world@PB(s+'Foot').head
    k=PB(s+'Leg').constraints.new('IK'); k.target=t; k.chain_count=2; ik.append((PB(s+'Leg'),k))
    t2=bpy.data.objects.new('fr'+s,None); sc.collection.objects.link(t2); t2.matrix_world=arm.matrix_world@PB(s+'Foot').matrix
    k=PB(s+'Foot').constraints.new('COPY_ROTATION'); k.target=t2; ik.append((PB(s+'Foot'),k))
D=dict(sh=17,hx=0,hy=0,hz=-3,bend=8,yaw=0,roll=0,hd=-4,hyaw=0,Ll=66,Lx=-8,Lz=0,Le=-24,Rl=66,Rx=-8,Rz=0,Re=-24)
def pose(v):
    for b in arm.pose.bones: b.matrix_basis.identity()
    bpy.context.view_layer.update(); h=PB('Hips'); h.matrix=Matrix.Translation(Vector((v['hx'],v['hy'],v['hz']))*U)@h.matrix; bpy.context.view_layer.update()
    rot('Hips','Z',v['yaw']*.25); rot('Spine','X',v['bend']); rot('Spine','Y',v['roll']); rot('Spine','Z',v['yaw']*.75)
    rot('Head','X',v['hd']-v['bend']*.55); rot('Head','Z',v['hyaw']-v['yaw']*.6)
    for s,q in(('L',1),('R',-1)):
        n='Left' if s=='L' else 'Right'; rot(n+'Shoulder','Y',q*v['sh']); rot(n+'Arm','Y',q*(v[s+'l']-v['sh'])); rot(n+'Arm','X',v[s+'x']); rot(n+'Arm','Z',-q*v[s+'z']); rot(n+'ForeArm','X',v[s+'e'])
armv=[i for i,w in enumerate(W) if w.get('LeftHand',0)+w.get('RightHand',0)+w.get('LeftForeArm',0)+w.get('RightForeArm',0)>.5]
def low():
    e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=e.to_mesh(); r=min((e.matrix_world@m.vertices[i].co).z for i in armv)/U; e.to_mesh_clear(); return r
K=lambda **k:{**D,**k}
hit=K(hy=-5,hz=-13,bend=40,hd=-14,Ll=70,Rl=70,Le=-6,Re=-6); a,b=-100.,20.
for _ in range(13):
    m=(a+b)/2; hit['Lx']=hit['Rx']=m; pose(hit)
    if low()<0: b=m
    else: a=m
hit['Lx']=hit['Rx']=a; pose(hit); print('INFO hit angle %.1f fists at %.1f'%(a,low()))
two=lambda l,x,e:dict(Ll=l,Rl=l,Lx=x,Rx=x,Le=e,Re=e)
up=K(sh=-12,hy=3,hz=-1,bend=-16,hd=2,**two(74,-168,-22)); up2=K(sh=-14,hy=4,hz=-1,bend=-21,hd=4,**two(74,-176,-28))
S1=[(0,D),(8,K(hz=-8,bend=18,**two(62,14,-20))),(21,up),(36,up2),(40,hit),(43,{**hit,'hz':-11.5,'bend':37}),(47,hit),(60,hit),(80,D),(90,D)]
wind=K(sh=4,hx=-4,hz=-7,bend=10,yaw=-38,hyaw=-6,roll=-5,Rl=14,Rz=-38,Rx=0,Re=0,Ll=58,Lx=-34,Le=-34); wind2={**wind,'yaw':-44,'Rz':-46,'hz':-8}
end=K(sh=6,hx=5,hy=-3,hz=-9,bend=20,yaw=46,hyaw=8,roll=6,Rl=22,Rz=62,Rx=0,Re=0,Ll=60,Lx=26,Le=-12); end2={**end,'yaw':52,'Rz':70}
S2=[(0,D),(16,wind),(28,wind2),(36,end),(42,end2),(52,end2),(72,D),(80,D)]
def keyed(S,fast):
    def at(f):
        for (fa,p),(fb,q) in zip(S,S[1:]):
            if fa<=f<=fb:
                t=(f-fa)/(fb-fa); t=t**2.2 if fa in fast else t*t*(3-2*t); v={k:p[k]+(q[k]-p[k])*t for k in p}; pose(v); n=0
                while low()<-.5 and n<40: v['Lx']-=2; v['Rx']-=2; pose(v); n+=1
                return
    return at
def idle(f):
    t=2*math.pi*f/120; pose(K(Le=EL,Re=EL,hx=1.5*math.sin(t),hz=-3-1.2*math.sin(2*t),bend=8+2.2*math.sin(2*t+.5),roll=1.8*math.sin(t),yaw=2.5*math.sin(t-.6),hyaw=9*math.sin(t-1),hd=-4+3*math.sin(2*t+1.2),Lx=-8+4*math.sin(2*t),Rx=-8+4*math.sin(2*t+.7),Ll=66-2*math.sin(2*t+.5),Rl=66-2*math.sin(2*t+.5)))
EL=-24
while min((idle(f),low())[1] for f in range(0,120,10))<1: EL-=3
print('INFO idle elbow',EL)
grab=lambda a:{b.name:b.matrix.copy() for b in a.pose.bones}
def record(at,n): 
    r=[]
    for f in range(n): at(f); bpy.context.view_layer.update(); r.append(grab(arm))
    return r
# HIT: a jolt of the upper body only (the game adds it on top of any pose; frame 0 = the pose it is measured from)
S3=[(0,D),(3,K(bend=-9,roll=7,yaw=13,hd=17,hyaw=-9,Ll=52,Rl=48,Lx=-24,Rx=2,Le=-40,Re=-34)),(6,K(bend=2,roll=3,yaw=6,hd=5,Ll=60,Rl=58)),(10,K(bend=10,roll=-1,yaw=-2,hd=-6)),(15,D)]
# DEATH: struck upright, down on his knees, then over on his face with his arms out; he bounces once and lies still
low1=K(hz=-24,hy=-3,bend=20,hd=-16,roll=-3,Ll=62,Rl=62,Lx=4,Rx=4,Le=-14,Re=-14); wide=dict(Ll=20,Rl=14,Lx=16,Rx=6,Le=-10,Re=-16)
S4=[(0,D),(5,K(hy=3,bend=-15,hd=22,roll=6,yaw=9,Ll=44,Rl=40,Lx=-30,Rx=-14,Le=-40,Re=-30)),(10,K(hy=1,hz=-5,bend=-6,hd=14,roll=2,Ll=50,Rl=48)),(18,low1),(26,{**low1,'bend':24,'hd':-22}),(37,{**low1,**wide,'bend':10,'hd':-6}),(54,{**low1,**wide,'bend':9,'hd':2,'Ll':16,'Rl':10,'Lx':20,'Rx':10})]
FALL=[(0,0),(25,0),(37,78),(40,73),(44,78),(54,78)]
def topple(f):
    for (a,p),(b,q) in zip(FALL,FALL[1:]):
        if a<=f<=b: t=(f-a)/(b-a); return p+(q-p)*(t**2.4 if a==25 else t*t*(3-2*t))
C={'idle':record(idle,120),'klap':record(keyed(S1,{36}),91),'zwaai':record(keyed(S2,{28}),81),'geraakt':record(keyed(S3,{0}),16),'val':record(keyed(S4,{26}),55)}
a2,m2=imp(loopf); act=a2.animation_data.action; n=int(round(act.frame_range[1])); r=[]
for f in range(n): sc.frame_set(f); bpy.context.view_layer.update(); r.append(grab(a2))
RR={b.name:b.matrix_local.copy() for b in a2.data.bones}
chest=[M[pre+'Spine2']@RR[pre+'Spine2'].inverted() for M in r]; lean=sum(math.degrees(T.to_euler().x) for T in chest)/len(r); mid0=(RR[pre+'LeftArm'].translation+RR[pre+'RightArm'].translation)/2
for M,T in zip(r,chest):   # Meshy's spine leans far back here: set the chest at 10 degrees forward, hung between the shoulders; elbows bent so the fists stay off the floor
    Q=(Matrix.Rotation(math.radians(10-lean),4,'X')@T).to_3x3().to_4x4(); T=Matrix.Translation((M[pre+'LeftArm'].translation+M[pre+'RightArm'].translation)/2-Q@mid0)@Q
    for n in('Spine','Spine1'): M[pre+n]=T@RR[pre+n]
pts={n:[P[i] for i,w in enumerate(W) if w.get(n,0)>.6] for n in('LeftForeArm','LeftHand','RightForeArm','RightHand')}
def bent(M,el,sp):
    o={}
    for s,q in(('Left',1),('Right',-1)):
        for bone,axis,deg in((s+'Arm','Y',-q*sp),(s+'ForeArm','X',el)):
            h=(o.get(pre+bone) or M[pre+bone]).translation.copy(); X=Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,axis)@Matrix.Translation(-h)
            for n in M:
                if n.startswith((pre+s+'ForeArm',pre+s+'Hand')) or (bone==s+'Arm' and n==pre+bone): o[n]=X@(o.get(n) or M[n])
    return o
def lowest(el,sp): return min(((o[pre+n]@RR[pre+n].inverted())@p).z for M in r for o in [bent(M,el,sp)] for n in pts for p in pts[n][::4])/U
ft=[(P[i],[(pre+n,q) for n,q in w.items()]) for i,w in enumerate(W) if P[i].z<16*U]; lift=[]
for M in r:   # one foot always carries: put the lowest foot point on the floor in every frame
    D0={n:M[n]@RR[n].inverted() for n in M}; z=min(sum(((D0[n]@p).z*q for n,q in w),0)/sum(q for n,q in w) for p,w in ft); lift.append(round(-z/U,1))
    for n in M: M[n]=Matrix.Translation((0,0,-z))@M[n]
print('INFO walk lifted per frame',lift)
el,sp=-20,10
while lowest(el,sp)<1 and el>-95: el-=5; sp=min(26,sp+2)
for M in r: M.update(bent(M,el,sp))
print('INFO walk elbow',el,'spread',sp,'fists lowest %.1f'%lowest(0,0))
print('INFO walk chest lean was',round(lean))
# the fall: turn the whole body over his knees, and keep its lowest stone on the floor
RD={b.name:b.matrix_local.copy() for b in arm.data.bones}; PW=[(P[i],[(pre+n,q) for n,q in w.items()]) for i,w in enumerate(W)]
def floorz(M):
    D0={n:M[n]@RD[n].inverted() for n in {n for _,w in PW for n,_ in w}}
    return min(sum(((D0[n]@p).z*q for n,q in w),0)/sum(q for n,q in w) for p,w in PW[::3])
drop=[]
for f,M in enumerate(C['val']):
    T=Matrix.Translation((0,-9*U,6*U))@Matrix.Rotation(math.radians(topple(f)),4,'X')@Matrix.Translation((0,9*U,-6*U))
    for n in M: M[n]=T@M[n]
    z=floorz(M) if f>10 else min(0,floorz(M)); drop.append(round(z/U,1))
    for n in M: M[n]=Matrix.Translation((0,0,-z))@M[n]
print('INFO fall floor shift',drop)
C['loop']=r; bpy.data.objects.remove(m2); bpy.data.objects.remove(a2)
for b,k in ik: b.constraints.remove(k)
# --- swinging bones: damped springs in world space, never into the body
RL={b.name:b.matrix_local.copy() for b in arm.data.bones}; par={b.name:(b.parent.name if b.parent else None) for b in arm.data.bones}; order=[b.name for b in arm.data.bones]
extra=[b[0] for b in bones]; rd={n:(RL[n].to_3x3()@Vector((0,1,0))).normalized() for n in extra}
def swing(fr,loop,walk):
    d={};v={}; N=len(fr); out=None
    for rnd in range(4 if loop else 1):
        for f in range(-20 if (rnd==0 and not loop) else 0,N):
            M=fr[max(f,0)]
            for n in extra:
                p=par[n]; base=M[p]@RL[p].inverted()@RL[n]; S=(M[pre+'Spine']@RL[pre+'Spine'].inverted()).to_3x3(); want=(S@rd[n]).normalized(); down=Vector((0,0,-1))
                if n=='mand': tgt=(down*.85+want*.15).normalized(); st,da=.10,.86
                else:
                    q=int(n[-1]); tgt=(down*.7+want*.3+Vector((0,.12*walk,0))).normalized(); st,da=(.22-.05*q),.74
                # the hinge itself moves: drag the free end behind it
                h=base.translation.copy(); key=n+'h'; mv=(h-d[key])/U if key in d else Vector(); d[key]=h
                if n not in d: d[n]=tgt.copy(); v[n]=Vector()
                v[n]=(v[n]+(tgt-d[n])*st-mv*(.012 if n=='mand' else .016))*da; x=(d[n]+v[n]).normalized()
                L=S.inverted()@x; lim=rd[n].y
                if n=='mand': L.y=min(L.y,lim+.02); L.x=max(-.3,min(.3,L.x))
                else: L.y=max(L.y,lim-.02); L.x=max(rd[n].x-.25,min(rd[n].x+.25,L.x))
                x=(S@L).normalized(); d[n]=x
                cur=(base.to_3x3()@Vector((0,1,0))).normalized(); R=cur.rotation_difference(x).to_matrix().to_4x4()
                M[n]=Matrix.Translation(h)@R@Matrix.Translation(-h)@base
    return fr
C['idle']=swing(C['idle'],True,0); C['loop']=swing(C['loop'],True,1); C['klap']=swing(C['klap'],False,0); C['zwaai']=swing(C['zwaai'],False,0); C['geraakt']=swing(C['geraakt'],False,0); C['val']=swing(C['val'],False,0)
# --- write every clip as keys
arm.animation_data_create()
for name,fr in C.items():
    for b in arm.pose.bones: b.matrix_basis.identity()
    ac=bpy.data.actions.new(name); ac.use_fake_user=True; arm.animation_data.action=ac; seq=fr+([fr[0]] if name in('idle','loop') else []); last={}
    for f,M in enumerate(seq):
        for n in order:
            p=par[n]; b=arm.pose.bones[n]; B=RL[n].inverted()@M[n] if p is None else (RL[p].inverted()@RL[n]).inverted()@M[p].inverted()@M[n]
            l,q,s=B.decompose()
            if n in last and last[n].dot(q)<0: q.negate()
            last[n]=q.copy(); b.rotation_quaternion=q; b.keyframe_insert('rotation_quaternion',frame=f)
            if n==pre+'Hips' or n in[pre+q for q in('Spine','Spine2','Neck','LeftShoulder','RightShoulder','LeftUpLeg','RightUpLeg')]: b.location=l; b.keyframe_insert('location',frame=f)
    print('INFO clip',name,len(seq)-1,'frames')
print('INFO tris',{o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in [ob]+parts})
for o in list(bpy.data.objects):
    if o.type=='EMPTY': bpy.data.objects.remove(o)
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=outb)
for im in bpy.data.images:
    q=1024 if im.colorspace_settings.name=='sRGB' else 512
    if im.size[0]>q: im.scale(q,q)
bpy.ops.export_scene.gltf(filepath=outg,export_animation_mode='ACTIONS',export_image_format='WEBP',export_image_quality=82)
