// node art-src/fish-30dec/round.mjs <original directory including stall.glb>
// Inputs from c5957939: models/fish plus models/fish-stall.glb as stall.glb.
// Sculpt the species meshes in their own coordinates, then unwrap both sides together.
// Keep the original paintings, rig coordinates, index buffers and draw budgets.
import fs from 'node:fs';
import sharp from 'sharp';
import { Vector3 } from 'three';

const folder = 'client/src/assets/models/';
const source = process.argv[2];
const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a,x));
const bell = x => Math.exp(-x*x);
const ramp = x => clamp(x)**2 * (3 - 2*clamp(x));

function sculpt(id, p) {
  const {x,y,z} = p;
  // Do not fatten the thin membranes of the tail. Give the shoulder a fuller
  // cross section, tapering from gill cover to peduncle.
  const trunk = ramp((x+.38)/.22) * ramp((.5-x)/.18);
  const girth = /puffer|angelfish|cask|bootfish|tipper/.test(id) ? .035 :
    /catfish|stormwhisker|goby|loach/.test(id) ? .18 : .12;
  p.z *= 1 + girth * trunk * bell(y/.18);
  if (id === 'stripe_pike') {
    // Broad duckbill, narrower cheeks, long low back, high fork behind the peduncle.
    const jaw = ramp((x-.335)/.115);
    p.y = y*(1-.18*trunk-.42*jaw) + .008*jaw;
    p.z = z*(1-.12*trunk+.1*jaw);
    p.x -= .042 * ramp((x-.06)/.28) * (1-ramp((x-.34)/.16));
  } else if (id === 'moonscale_eel') {
    // Preserve the winding centre line but slim the tube.
    p.z *= .81;
  } else if (/gar|swordfish|sturgeon/.test(id)) {
    const bill = ramp((x-.18)/.21);
    p.z *= 1-.22*bill;
    p.y *= 1-.15*bill;
  } else if (/goby|catfish|stormwhisker/.test(id)) {
    p.y *= 1-.09*ramp((x-.08)/.25);
  }
  return p;
}

// Fit each triangle's true edge lengths to the skin. A local rigid rotation
// followed by averaging at shared corners lets UVs travel over the back and
// under the chin. Anchor highly visible features (eyes, scales) on the flanks.
function unwrap(points, uv, indices, width, height, density) {
  const groups = new Map();
  const corners = points.map(({x,y,z},i)=>{
    const u=uv[2*i]*width, v=uv[2*i+1]*height;
    const key=[x,y,Math.abs(z),u/width,v/height].map(t=>Math.round(t*1e5)).join();
    if (!groups.has(key)) groups.set(key,{u,v,x:u,y:v});
    return groups.get(key);
  });
  const faces=[];
  for(let k=0;k<indices.length;k+=3) {
    const [i,j,l]=indices.subarray(k,k+3);
    const a=points[i], b=points[j].clone().sub(a), c=points[l].clone().sub(a);
    const cross=b.clone().cross(c), area=cross.length(), len=b.length();
    if(area<1e-10) continue;
    const A=corners[i],B=corners[j],C=corners[l];
    const sign=Math.sign((B.u-A.u)*(C.v-A.v)-(C.u-A.u)*(B.v-A.v)) || 1;
    const dx=len*density, ex=b.dot(c)*density/len, ey=sign*area*density/len;
    const weight=area/(b.lengthSq()+c.lengthSq()+b.distanceToSquared(c));
    const lock=.018+.32*(Math.abs(cross.z)/area)**6;
    faces.push({A,B,C,dx,ex,ey,weight,lock});
  }
  for(let step=0;step<55;step++){
    for(const o of groups.values()) o.s=o.t=o.w=0;
    for(const {A,B,C,dx,ex,ey,weight,lock} of faces){
      const x=(A.x+B.x+C.x)/3,y=(A.y+B.y+C.y)/3;
      const r=dx*(B.x-x)+ex*(C.x-x)+ey*(C.y-y);
      const s=dx*(B.y-y)+ex*(C.y-y)-ey*(C.x-x);
      const d=Math.hypot(r,s)||1, cos=r/d,sin=s/d;
      const u=x-((dx+ex)*cos-ey*sin)/3,v=y-((dx+ex)*sin+ey*cos)/3;
      const add=(o,X,Y)=>{
        o.s+=weight*(X+lock*o.u);
        o.t+=weight*(Y+lock*o.v);
        o.w+=weight*(1+lock);
      };
      add(A,u,v); add(B,u+dx*cos,v+dx*sin); add(C,u+ex*cos-ey*sin,v+ex*sin+ey*cos);
    }
    for(const o of groups.values()) if(o.w){o.x=o.s/o.w;o.y=o.t/o.w;}
  }
  // Relax the remaining pinches (usually at a fin root). Project the
  // worst triangles onto a bounded ratio of the two principal stretches.
  for(let step=0;step<40;step++){
    for(const {A,B,C,dx,ex,ey} of faces){
      const u=B.x-A.x,v=B.y-A.y,s=C.x-A.x,t=C.y-A.y;
      const b=dx*dx,c=ex*ex+ey*ey,d=dx*ex;
      const k=2.65*dx*Math.abs(ey)*Math.sign(u*t-v*s || 1);
      const error=(u*u+v*v)*c+(s*s+t*t)*b-2*d*(u*s+v*t)-k*(u*t-v*s);
      if(error<=0) continue;
      const bx=2*(u*c-d*s)-k*t, by=2*(v*c-d*t)+k*s;
      const cx=2*(s*b-d*u)+k*v, cy=2*(t*b-d*v)-k*u;
      const gain=.65*error/((bx+cx)**2+(by+cy)**2+bx*bx+by*by+cx*cx+cy*cy);
      A.x+=gain*(bx+cx); A.y+=gain*(by+cy);
      B.x-=gain*bx; B.y-=gain*by;
      C.x-=gain*cx; C.y-=gain*cy;
    }
    for(const o of groups.values()){
      o.x=clamp(o.x,.003*width,.997*width);
      o.y=clamp(o.y,.003*height,.997*height);
    }
  }
  corners.forEach((o,i)=>{
    uv[2*i]=clamp(o.x/width,.003,.997);
    uv[2*i+1]=clamp(o.y/height,.003,.997);
  });
}

function read(id){
  const file=fs.readFileSync(source+'/'+id+'.glb');
  const end=20+file.readUInt32LE(12);
  const json=JSON.parse(file.toString('utf8',20,end));
  const view=i=> {
    const v=json.bufferViews[i], start=end+8+(v.byteOffset||0);
    return file.subarray(start,start+v.byteLength);
  };
  const array=(i,T=Float32Array)=>new T(file.buffer,file.byteOffset+end+8+(json.bufferViews[i].byteOffset||0),view(i).length/T.BYTES_PER_ELEMENT);
  return {file,json,array,image:view(json.images[0].bufferView)};
}

const stallIds=['lantern_carp','pebble_perch','stripe_pike','copper_trout','silver_dace','glowgill','sunspot_bream','northlight_char'];
const skins=new Map();
const ids=fs.readdirSync(source).filter(f=>f.endsWith('.glb')&&f!=='stall.glb').map(f=>f.slice(0,-4));
for(const id of [...ids,'small/silver_dace']){
  const {file,array,image,json}=read(id);
  const p=array(0),n=array(1),uv=array(2),ix=array(3,Uint16Array);
  const {width,height}=await sharp(image).metadata();
  const pts=[];
  for(let k=0;k<p.length;k+=3){
    const v=new Vector3().fromArray(p,k);
    // Transform normals with the cofactor of the local deformation.
    const axis=j=>sculpt(id,v.clone().setComponent(j,v.getComponent(j)+.0001)).sub(sculpt(id,v.clone()));
    const a=axis(0),b=axis(1),c=axis(2);
    b.clone().cross(c).multiplyScalar(n[k]).addScaledVector(c.clone().cross(a),n[k+1])
      .addScaledVector(a.cross(b),n[k+2]).normalize().toArray(n,k);
    pts.push(sculpt(id,v));
    v.toArray(p,k);
  }
  if(stallIds.includes(id)) skins.set(id,{from:uv.slice(),to:uv});
  unwrap(pts,uv,ix,width,height,width*.90);
  const bounds=json.accessors[0];
  for(let j=0;j<3;j++){
    const values=pts.map(v=>v.getComponent(j));
    bounds.min[j]=Math.min(...values);bounds.max[j]=Math.max(...values);
  }
  // Update accessor bounds without changing binary offsets inside the chunk.
  json.asset.extras={skin:'round'};
  const h=Buffer.from(JSON.stringify(json)), header=Buffer.alloc((h.length+3)&~3,32);
  h.copy(header);
  const out=Buffer.concat([file.subarray(0,20),header,file.subarray(20+file.readUInt32LE(12))]);
  out.writeUInt32LE(out.length,8);out.writeUInt32LE(header.length,12);
  fs.writeFileSync(folder+'fish/'+id+'.glb',out);
}

// The counter and smokehouse contain decimated copies. Transfer the change
// in skin coordinates through their eight atlas tiles (build_fish_stall.py).
const stall=read('stall');
for (const view of [2,7]) {
  const uv=stall.array(view,Uint16Array);
  for(let i=0;i<uv.length;i+=2){
    const x=uv[i]*8/65535-4,y=uv[i+1]*8/65535-6;
    if(x<=0||y<=0) continue;
    const col=Math.min(3,Math.floor(x)),row=Math.min(1,Math.floor(y));
    const {from,to}=skins.get(stallIds[col+row*4]);
    const u=x-col,v=y-row;
    let du=0,dv=0,sum=0;
    for(let j=0;j<from.length;j+=2){
      const w=1/(.0001+(u-from[j])**2+(v-from[j+1])**2)**2;
      du+=w*(to[j]-from[j]); dv+=w*(to[j+1]-from[j+1]); sum+=w;
    }
    uv[i]=Math.round((4+col+clamp(u+du/sum,.008,.992))*65535/8);
    uv[i+1]=Math.round((6+row+clamp(v+dv/sum,.016,.984))*65535/8);
  }
}
fs.writeFileSync(folder+'fish-stall.glb',stall.file);
