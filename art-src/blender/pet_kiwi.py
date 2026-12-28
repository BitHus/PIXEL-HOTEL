"""Blender 5.3 - pet-kiwi. Geometry and preview helpers adapted from huisdieren/atelier.py."""
import bpy,bmesh,numpy as np
from math import *
from mathutils import Vector as V, Euler
from pathlib import Path
root=Path(__file__).parent
def start():
 global vs,fs,cs,sm,sc
 bpy.ops.wm.read_factory_settings(use_empty=True)
 vs=[];fs=[];cs=[];sm=[];sc=bpy.context.scene
def mesh(c,points,faces,s=False):
 i=len(vs);vs.extend(points)
 for j,f in enumerate(faces):
  fs.append(tuple(i+k for k in f));cs.append(c[j%len(c)] if isinstance(c,list) else c);sm.append(s)
def loft(c,rings,s=True,cap=True):
 n=len(rings[0]);m=n*(len(rings)-1)
 faces=[(i+j,i+(j+1)%n,i+(j+1)%n+n,i+j+n) for i in range(0,m,n) for j in range(n)]
 if cap:faces+=[tuple(reversed(range(n))),tuple(range(m,m+n))]
 mesh(c,sum(rings,[]),faces,s)
def angles(n):return [tau*j/n for j in range(n)]
def rot(p,r):return Euler(r).to_matrix() if isinstance(r,tuple) else V((0,0,1)).rotation_difference(V(r)).to_matrix() if r else None
def profile(c,p,levels,n=12,r=None,s=True):
 M=rot(p,r)
 def point(v):return V(p)+(M@V(v) if M else V(v))
 loft(c,[[point((x*cos(a),y*sin(a),z)) for a in angles(n)] for z,x,y in levels],s)
def ball(c,x,y,z,a,b=None,d=None,n=8,m=4,r=None,s=True):
 b=b or a;d=d or a
 M=rot(None,r)
 def pt(v):return V((x,y,z))+(M@V(v) if M else V(v))
 pts=[pt((a*cos(t)*sin(u*pi/m),b*sin(t)*sin(u*pi/m),-d*cos(u*pi/m))) for u in range(1,m) for t in angles(n)]
 k=len(pts);pts.extend([pt((0,0,-d)),pt((0,0,d))])
 faces=[(i+j,i+(j+1)%n,i+(j+1)%n+n,i+j+n) for i in range(0,k-n,n) for j in range(n)]
 for j in range(n):faces.extend([(k,(j+1)%n,j),(k+1,k-n+j,k-n+(j+1)%n)])
 mesh(c,pts,faces,s)
def rgb(c):return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
import sys,struct,json
from mathutils import Quaternion
def part(k,*p):
 global current,parts,base,shapes
 if not fs:parts={};base={};shapes={}
 current=k
 if p:parts[k]=[];base[k]=V(p)

geometry=mesh
def mesh(c,points,faces,s=False):
 parts[current].extend(range(len(fs),len(fs)+len(faces)))
 geometry(c,points,faces,s)

def finish(name,dims):
 global obs,height,scale,origin,kind
 kind=name[4:]
 count=sum(len(f)-2 for f in fs)
 print('MODEL',name,count,flush=True)
 if not 1500<=count<=2500:raise ValueError(count)
 xyz=np.array(vs);size=np.ptp(xyz,axis=0)
 height=dims[-1] if isinstance(dims,tuple) else dims
 scale=np.broadcast_to(np.array(dims)/size if isinstance(dims,tuple) else height/size[2],(3,))
 origin=np.array([0,0,xyz[:,2].min()])
 obs={};sc.render.fps=24
 mat=bpy.data.materials.new('Fur');mat.use_nodes=True
 nodes=mat.node_tree.nodes;bs=nodes.get('Principled BSDF');vc=nodes.new('ShaderNodeVertexColor');vc.layer_name='Tint'
 mat.node_tree.links.new(vc.outputs[0],bs.inputs[0]);bs.inputs['Roughness'].default_value=.63
 for k,ids in parts.items():
  indices=sorted({v for i in ids for v in fs[i]});ix={v:i for i,v in enumerate(indices)}
  me=bpy.data.meshes.new(k);me.from_pydata(((xyz[indices]-base[k])*scale).tolist(),[],[[ix[v] for v in fs[i]] for i in ids]);me.update()
  o=obs[k]=bpy.data.objects.new(k,me);sc.collection.objects.link(o)
  o.location=(np.array(base[k])-origin)*scale
  me.materials.append(mat)
  col=me.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='CORNER')
  for f,i in zip(me.polygons,ids):
   f.use_smooth=True
   for j in f.loop_indices:col.data[j].color=rgb(cs[i])
  bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
  for e in bm.edges:
   if e.calc_face_angle(0)>1.35:e.smooth=False
  bm.to_mesh(me);bm.free();me.update()
 path=root/(name+'.glb')
 bpy.context.view_layer.update()
 bpy.ops.export_scene.gltf(filepath=str(path),export_yup=True,export_vertex_color='ACTIVE',export_animations=False,export_morph=False)
 sc.render.use_persistent_data=True
 studio(name)
 animate(path)


def read(path):
 im=bpy.data.images.load(str(path),check_existing=False);a,b=im.size;arr=np.empty(a*b*4,'f');im.pixels.foreach_get(arr);arr=arr.reshape(b,a,4)[::-1]
 bpy.data.images.remove(im)
 return arr[:,:,:3]*arr[:,:,3:]+1-arr[:,:,3:]
def put(canvas,pix,x,y,w,h):
 b,a=pix.shape[:2];s=min(w/a,h/b);u,v=round(a*s),round(b*s);x+=(w-u)//2;y+=(h-v)//2
 canvas[y:y+v,x:x+u,:3]=pix[(np.arange(v)/s).astype(int)[:,None],(np.arange(u)/s).astype(int)]
def save(canvas,path):
 h,w=canvas.shape[:2];im=bpy.data.images.new('Board',w,h);im.pixels.foreach_set(canvas[::-1].copy().ravel());im.filepath_raw=str(path);im.file_format='PNG';im.save();bpy.data.images.remove(im)
def render(angle,dim,center,width,elev=.12,samples=3):
 cam=sc.camera;cam.data.ortho_scale=width
 direction=V((sin(radians(angle)),-cos(radians(angle)),elev));cam.location=V(center)+direction*5;cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
 sc.render.resolution_x=sc.render.resolution_y=dim;sc.cycles.samples=samples
 path=root/'frame.png';sc.render.filepath=str(path);bpy.ops.render.render(write_still=True)
 pix=read(path);path.unlink();return pix
def studio(name):
 sc.render.engine='CYCLES';sc.cycles.use_denoising=True;sc.render.film_transparent=True;sc.cycles.max_bounces=2
 sc.cycles.sample_clamp_indirect=2
 sc.world=bpy.data.worlds.new('Studio');sc.world.color=(.72,.72,.72)
 sc.view_settings.view_transform='Khronos PBR Neutral'
 sc.render.resolution_percentage=100
 def node(data):
  ob=bpy.data.objects.new(data.name,data);sc.collection.objects.link(ob);return ob
 for pos,en,sz in [((-1.4,-2,3),86,2),((1.5,.9,2),63,1.3),((1,-2,.6),29,1.6),((0,1.4,-.4),25,1.8)]:
  l=node(bpy.data.lights.new('Soft','AREA'));l.location=pos;l.rotation_euler=(-l.location).to_track_quat('-Z','Y').to_euler();l.data.energy=en;l.data.size=sz
 cam=node(bpy.data.cameras.new('View'));sc.camera=cam;cam.data.type='ORTHO'

 ref=read(Path('C:/Users/ajren/Desktop/Bladen/nieuw-pet-kiwi.subject.png'))
 canvas=np.ones((750,1200,4),'f')
 put(canvas,ref[112:362,450:1420],0,0,1200,258)
 for i,(angle,elev,width) in enumerate([(0,.04,.32),(86,.04,.43),(180,.04,.32),(35,.7,.39),(-55,1.43,.44)]):
  pix=render(angle,400,(0,-.053 if i in (1,3,4) else 0,.127),width,elev,6)
  if i<3:put(canvas,pix,i*400,258 if i==1 else 282,400,374 if i==1 else 300)
  else:put(canvas,pix,(i-3)*245,566,245,184)
  if i in (0,3):put(canvas,pix,530+30*i,620,64,64)
 put(canvas,ref[:358,110:340],777,568,143,181)
 put(canvas,render(0,128,(0,0,.125),.32,.04),942,694,55,55)
 save(canvas,root/(name+'-vergelijk.png'))
 

def gif(file,frames,n):
 # Stable palette from most common toy colours plus evenly spaced shade samples.
 pixels=np.clip(np.array(frames)*255+.5,0,255).astype('uint8')
 h,w=pixels.shape[1:3]
 r,g,b=pixels.astype('int32').transpose(3,0,1,2)>>3
 codes=r*1024+g*32+b
 hist=np.bincount(codes.ravel(),minlength=32768)
 ids=np.flatnonzero(hist)
 def colors(i):return np.stack((i//1024,i//32%32,i%32),1)*8+4
 pal=colors(hist.argsort()[-256:]);pal[-1]=255
 lut=np.zeros(32768,'uint8')
 for group in np.array_split(ids,1+len(ids)//512):
  lut[group]=((colors(group)[:,None]-pal)**2).sum(2).argmin(1)
 def word(x):return struct.pack('<H',x)
 out=bytearray(b'GIF89a'+word(w)+word(h)+bytes([247,255,0])+pal.astype('uint8').tobytes()+b'\x21\xff\x0bNETSCAPE2.0\x03\x01\0\0\0')
 for j,frame in enumerate(lut[codes]):
  delay=round((j+1)*100*n/len(frames)/24)-round(j*100*n/len(frames)/24)
  out+=b'\x21\xf9\x04\x04'+word(delay)+b'\0\0,\0\0\0\0'+word(w)+word(h)+b'\0\x08'
  # LZW reset before code width exceeds 9 bits.
  data=bytearray();bits=val=0
  def emit(v):
   nonlocal bits,val
   val|=v<<bits;bits+=9
   while bits>=8:data.append(val&255);val>>=8;bits-=8
  emit(256);table={};src=frame.tobytes();p=src[0]
  for q in src[1:]:
   pair=(p,q)
   if pair in table:p=table[pair];continue
   emit(p);table[pair]=258+len(table);p=q
   if len(table)==250:emit(256);table.clear()
  emit(p);emit(257)
  if bits:data.append(val)
  for i in range(0,len(data),255):
   block=data[i:i+255];out.append(len(block));out.extend(block)
  out.append(0)
 file.write_bytes(out+b';')



def build():
 start()
 # Dimensions in thousandths of D
 part('body',0,0,133)
 ball('773e2c',0,10,131,95,111,103,16,8)
 ball('a05639',0,-78,150,62,69,55,14,7)
 # Arched overlapping mantle, staggered tips
 for row,(count,lat,length,width) in enumerate([(9,-.47,.85,35),(11,.02,.94,34),(10,.56,.94,35),(7,1.12,1.02,35)]):
  for i,t in enumerate(angles(count)):
   t+=(row%2)*pi/count
   if cos(t)>.78 and row in (1,2):continue
   def feather(u,x,h):
    a=lat+length*u+.04*cos(3*t)
    return V(((95+h)*cos(a)*sin(t)+x*cos(t),
              10-(111+h)*cos(a)*cos(t)+x*sin(t),
              131+(102+h)*sin(a)))
   rings=[]
   for u,w,h,r in [(-.56,.16,5,3),(-.39,.76,4,8),(-.09,1,1,10),(.45,.48,-6,6)]:
    rings.append([feather(u,width*w*sin(b),h+r*cos(b)) for b in angles(5)])
   loft(['81422e','904930','9e5135','aa5b3e'][row] if i%3 else ['783d2a','88432d','984b32','a45639'][row],rings)

 ball('ab593a',0,10,228,33,38,12,10,5)
 # Swept cheek and crown feathers
 for t in [-1.65,-1.02,-.52,0,.52,1.02,1.65]:
  rings=[]
  for y,w,r,h in [(-130,8,4,34),(-109,20,9,53),(-79,21,10,63),(-49,6,4,65)]:
   rings.append([((h+r*cos(b))*sin(t)+w*sin(b)*cos(t),y,
                  150+(h+r*cos(b))*cos(t)-w*sin(b)*sin(t)) for b in angles(5)])
  loft('a95739' if abs(t)<1 else '9d5036',rings)
 for s in (-1,1):
  ball('221b1d',s*32,-135,157,9,8,14,10,5)
  ball('fffaf2',s*32-1,-142,162,2.4,2,2.5,5,3)
 # Horn follows a curved centre line
 loft([c for c in ['ce8850','e6a668','ebb074','e2a264','d69355'] for j in range(8)]+['c5844f']*2,
      [[(w*cos(a),y-r*sin(a)*sin(p),z+r*sin(a)*cos(p)) for a in angles(8)]
       for y,z,w,r,p in [(-137,141,21,20,.36),(-159,132,19,17,.47),(-191,111,14,14,.67),(-217,84,10,11,.88),(-232,61,6,7,1),(-236,54,3,3,1)]])
 for s in (-1,1):
  x=40*s
  part('footL' if s>0 else 'footR',x,0,14)
  profile('655956',(x,0,0),[(9,19,17),(25,16,16),(62,19,19)],7)
  ball('766965',x,-7,14,26,28,14,8,4)
  for j in (-1,0,1):
   ball('80716d',x+18*j,-30+6*abs(j),11,12,25-4*abs(j),11,6,3,(0,0,j*.22))
 finish('pet-kiwi',.25)

def pose(clip,t):
 a=tau*t
 body=obs['body']
 def pulse(b,e):return sin(pi*(t-b)/(e-b))**2 if b<t<e else 0
 if clip=='idle':
  dip=pulse(.57,.81)
  look=pulse(.09,.49)
  z=1+.016*sin(2*a)-.035*dip
  body.location=(.004*look,0,.133+.002*sin(2*a)-.006*dip)
  body.rotation_euler=(.19*dip-.13*look-.034*sin(2*a),.075*look,.23*look-.07*dip)
 else:
  z=1-.018*cos(2*a)
  body.location=(.009*sin(a),0,.136-.005*cos(2*a))
  body.rotation_euler=(.036+.052*sin(2*a-.5),.073*sin(a),.068*cos(a))
 body.scale=(1/sqrt(z),1/sqrt(z),z)
 for s,k in [(1,'footL'),(-1,'footR')]:
  o=obs[k]
  u=(t+(.5 if s<0 else 0))%1 if clip=='walk' else .25
  lift=max(0,-sin(tau*u))
  dy=.032*(4*u-1 if u<.5 else cos(tau*(u-.5)))
  o.rotation_euler.x=.46*lift*sin(2*tau*(u-.5))
  o.location=(s*.040,dy,.026*lift**2-min((o.rotation_euler.to_matrix()@p.co).z for p in o.data.vertices))
 bpy.context.view_layer.update()
def animate(path):
 src=path.read_bytes();end=20+struct.unpack_from('<I',src,12)[0]
 d=json.loads(src[20:end]);buf=bytearray(src[end+8:])
 def add(data,kind):
  raw=np.array(data,'<f4')
  d['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=raw.nbytes))
  buf.extend(raw.tobytes())
  d['accessors'].append(dict(bufferView=len(d['bufferViews'])-1,componentType=5126,count=len(raw),type=kind,min=np.atleast_1d(raw.min(0)).tolist(),max=np.atleast_1d(raw.max(0)).tolist()))
  return len(d['accessors'])-1
 d['animations']=[]
 for clip,n in [('idle',72),('walk',20)]:
  frames=[];tracks={}
  for f in range(n+1):
   pose(clip,f/n)
   for i,node in enumerate(d['nodes']):
    k=node['name'];o=obs[k];x,y,z=o.location;u,v,w=o.scale;q=o.rotation_euler.to_quaternion()
    for channel,value in [('translation',(x,z,-y)),('rotation',(q.x,q.z,-q.y,q.w)),('scale',(u,w,v))]:
     tracks.setdefault((i,channel),[]).append(value)
    
   if f<n and (clip=='walk' or f%2==0):
    idle=clip=='idle'
    pix=render(39 if idle else 60,240,(0,-.056,.13),.416,.25,3)
    frames.append(pix)
  gif(path.with_name(path.stem+'-'+clip+'.gif'),frames,n)
  sam=[];ch=[];time=add(np.arange(n+1)/24,'SCALAR')
  for (i,key),values in tracks.items():
   a=np.array(values)
   assert np.allclose(a[0],a[-1],atol=1e-6),(clip,i,key)
   idx=add(a.flatten(),'SCALAR') if key=='weights' else add(a,'VEC4' if key=='rotation' else 'VEC3')
   ch.append(dict(sampler=len(sam),target=dict(node=i,path=key)))
   sam.append(dict(input=time,output=idx,interpolation='LINEAR'))
  d['animations'].append(dict(name=clip,samplers=sam,channels=ch))
  print('CLIP',path.name,clip,n,flush=True)
 d['buffers'][0]['byteLength']=len(buf)
 j=json.dumps(d,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
 path.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(buf)+len(j),len(j),0x4e4f534a)+j+struct.pack('<II',len(buf),0x004e4942)+buf)



build()
