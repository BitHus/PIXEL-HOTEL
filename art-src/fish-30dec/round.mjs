// node art-src/fish-30dec/round.mjs <original directory including stall.glb>
// Inputs from c5957939: models/fish plus models/fish-stall.glb as stall.glb.
// Sculpt the species meshes in their own coordinates, then unwrap both sides together.
// Keep the original paintings, rig coordinates, index buffers and draw budgets.
import fs from 'node:fs';
import sharp from 'sharp';
import { Vector3 } from 'three';

import eyes from './eyes.json' with {type:'json'};

// The atlas landmarks are (x,y) on a 500 by 200 reference grid and outer
// iris radius in horizontal units. Keep all seams and folds outside this disc.
// An extra sheet of UVs can enter it only across a boundary or fold edge.
function protectEye(id, width, height, corners, indices) {
  const [u,v,r] = eyes[id.replace('small/','')];
  const x=u*width/500,y=v*height/200,radius=(r+1)*width/500;
  const edges=new Map();
  for(let i=0;i<indices.length;i+=3) for(let j=0;j<3;j++){
    const a=indices[i+j],b=indices[i+(j+1)%3],c=indices[i+(j+2)%3];
    const A=corners[a],B=corners[b],C=corners[c];
    if(Math.hypot(A.u-x,A.v-y)>radius+width*.22) continue;
    const key=Math.min(a,b)*corners.length+Math.max(a,b);
    if(!edges.has(key)) edges.set(key,{A,B,others:[]});
    edges.get(key).others.push(C);
  }
  return ()=>{
    for(const {A,B,others} of edges.values()){
      const dx=B.x-A.x,dy=B.y-A.y;
      const side=C=>dx*(C.y-A.y)-dy*(C.x-A.x);
      if(others.length===2 && side(others[0])*side(others[1])<0) continue;
      const t=clamp(((x-A.x)*dx+(y-A.y)*dy)/(dx*dx+dy*dy||1));
      const sx=A.x+t*dx-x,sy=A.y+t*dy-y,d=Math.hypot(sx,sy);
      if(d>=radius||!d) continue;
      const gain=(radius/d-1)/((1-t)**2+t*t);
      A.x+=sx*gain*(1-t); A.y+=sy*gain*(1-t);
      B.x+=sx*gain*t; B.y+=sy*gain*t;
    }
  };
}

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
function unwrap(id,points, uv, indices, width, height, density) {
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
  const guard=protectEye(id,width,height,corners,indices);
  const [u,v,r]=eyes[id.replace('small/','')];
  // The original swordfish already has a second pupil on the forehead.
  // Relax that fold away before fixing the eye in place.
  const legacyFold=id==='squire_swordfish';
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
    for(const o of groups.values()) if(o.w){
      const lock=legacyFold?0:.65*bell(Math.hypot(o.u-u*width/500,o.v-v*height/200)/(r*1.6));
      o.x=(1-lock)*o.s/o.w+lock*o.u;o.y=(1-lock)*o.t/o.w+lock*o.v;
    }
    if(!legacyFold)guard();
  }
  // Relax the remaining pinches (usually at a fin root). Project the
  // worst triangles onto a bounded ratio of the two principal stretches.
  for(let step=0;step<70;step++){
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
    guard();
    for(const o of groups.values()){
      o.x=clamp(o.x,.003*width,.997*width);
      // The goby painting shows a sliver of the far eye beyond its brow.
      // Keep that part of the background off the bridge of the nose.
      const brow=id==='dune_goby' ? .355*ramp((o.x/width-.81)/.052) : 0;
      o.y=clamp(o.y,Math.max(.003,brow)*height,.997*height);
    }
  }
  corners.forEach((o,i)=>{
    uv[2*i]=clamp(o.x/width,.003,.997);
    uv[2*i+1]=clamp(o.y/height,.003,.997);
  });
}

// Relax the raised patch into the cheek before fitting the paint. Weld UV
// seams for this operation only. The stall has rotated, scaled copies so
// locate the patch in painting space and smooth in all three dimensions.
function settleEye(id, width, height, corners, indices, positions, normals, packed=false) {
  const [u,v,r]=eyes[id.replace('small/','')];
  const weld=new Map(), nodes=new Map();
  for(const i of new Set(indices)){
    const p=new Vector3().fromArray(positions,3*i);
    const key=p.toArray().join();
    if(!weld.has(key)) weld.set(key,{p,near:new Set(),normal:new Vector3(),weight:0});
    const a=weld.get(key);
    nodes.set(i,a);
    const d=Math.hypot(corners[i].x-u*width/500,corners[i].y-v*height/200)/(r*width/500);
    const raised=/goby|blindfish/.test(id);
    a.weight=Math.max(a.weight,raised ? .08*ramp(1.6-d) : ramp((2.35-d)/1.1));
  }
  for(let k=0;k<indices.length;k+=3)for(let j=0;j<3;j++){
    const a=nodes.get(indices[k+j]),b=nodes.get(indices[k+(j+1)%3]);
    a.near.add(b);b.near.add(a);
  }
  const patch=[...weld.values()].filter(a=>a.weight);
  for(let step=0;step<8;step++){
    for(const a of patch){
      const mean=new Vector3();
      for(const b of a.near)mean.add(b.p);
      a.next=a.p.clone().lerp(mean.divideScalar(a.near.size),.65*a.weight);
    }
    for(const a of patch)a.p=a.next;
  }
  for(let k=0;k<indices.length;k+=3){
    const a=nodes.get(indices[k]),b=nodes.get(indices[k+1]),c=nodes.get(indices[k+2]);
    const n=b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p));
    a.normal.add(n);b.normal.add(n);c.normal.add(n);
  }
  for(const [i,a] of nodes)if(a.weight){
    a.p.toArray(positions,3*i);
    const offset=i*(packed?4:3), scale=packed?127:1;
    const n=new Vector3().fromArray(normals,offset).normalize()
      .lerp(a.normal.clone().normalize(),Math.min(1,3*a.weight)).normalize();
    if(packed)n.multiplyScalar(scale).round();
    n.toArray(normals,offset);
  }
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
  // The simplified copies have their own topology. Keep their established
  // atlas transfer independent of how the full-resolution cheek unwraps.
  if(stallIds.includes(id)){
    const to=uv.slice();
    unwrap(id,pts,to,ix,width,height,width*.90);
    skins.set(id,{from:uv.slice(),to,width,height});
  }
  const raised=/goby|blindfish/.test(id);
  if(raised)unwrap(id,pts,uv,ix,width,height,width*.90);
  settleEye(id,width,height,pts.map((_,i)=>({x:uv[i*2]*width,y:uv[i*2+1]*height})),ix,p,n);
  pts.forEach((v,i)=>v.fromArray(p,3*i));
  if(!raised)unwrap(id,pts,uv,ix,width,height,width*.90);
  const bounds=json.accessors[0];
  for(let j=0;j<3;j++){
    const values=pts.map(v=>v.getComponent(j));
    bounds.min[j]=Math.min(...values);bounds.max[j]=Math.max(...values);
  }
  // Update accessor bounds without changing binary offsets inside the chunk.
  json.asset.extras={skin:'round'};
  // The original cave fish has blank skin and the sunglasses have opaque
  // lenses. Give each a small pupil in the shared flank texture.
  let binary=file.subarray(20+file.readUInt32LE(12));
  if(id==='grotto_blindfish'||id==='big_tipper'){
    const [u,v]=eyes[id], cx=u*width/500, cy=v*height/200;
    const cave=id==='grotto_blindfish', radius=cave?10:12;
    const iris=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <g transform="translate(${cx} ${cy})">
        <circle r="${radius}" fill="${cave?'#597890':'#c69746'}"/>
        <circle r="${radius*.78}" fill="${cave?'#b9dbe5':'#ffd78a'}"/>
        <circle r="${radius*.56}" fill="#192735"/>
        <circle cx="2" cy="-2" r="2" fill="white"/>
      </g></svg>`);
    const texture=await sharp(image).composite([{input:iris}]).webp({quality:88}).toBuffer();
    const view=json.bufferViews[json.images[0].bufferView];
    view.byteLength=texture.length;
    json.buffers[0].byteLength=view.byteOffset+texture.length;
    binary=Buffer.concat([binary.subarray(0,8+view.byteOffset),texture,Buffer.alloc((-texture.length)&3)]);
    binary.writeUInt32LE(binary.length-8,0);
  }
  const h=Buffer.from(JSON.stringify(json)), header=Buffer.alloc((h.length+3)&~3,32);
  h.copy(header);
  const out=Buffer.concat([file.subarray(0,20),header,binary]);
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
  // Decimation can move a fold right through the pupil. Find the nearest
  // patch covered once in each winding before growing the protected disc.
  const index=stall.array(view+1,Uint16Array);
  for(const [tile,id] of stallIds.entries()){
    const ox=4+tile%4,oy=6+Math.floor(tile/4);
    const {width,height}=skins.get(id);
    const corners=Array.from({length:uv.length/2},(_,i)=>{
      const x=(uv[2*i]*8/65535-ox)*width,y=(uv[2*i+1]*8/65535-oy)*height;
      return {x,y,u:x,v:y};
    });
    let group=[];
    function fit(){
      if(!group.length)return;
      const [u,v]=eyes[id],x=u*width/500,y=v*height/200;
      const hits=(px,py)=>{
        let left=0,right=0;
        for(let i=0;i<group.length;i+=3){
          const a=corners[group[i]],b=corners[group[i+1]],c=corners[group[i+2]];
          const side=(p,q)=>(q.x-p.x)*(py-p.y)-(q.y-p.y)*(px-p.x);
          const s=side(a,b),t=side(b,c),w=side(c,a);
          if(Math.min(s,t,w)>0)left++;
          if(Math.max(s,t,w)<0)right++;
        }
        return left===1&&right===1;
      };
      let dx=0,dy=0;
      search: for(let r=0;r<=60;r+=2)for(let k=0;k<32;k++){
        dx=r*Math.cos(k*Math.PI/16);dy=r*Math.sin(k*Math.PI/16);
        if(hits(x+dx,y+dy))break search;
      }
      const verts=new Set(group);
      for(const i of verts){
        const p=corners[i],weight=bell(Math.hypot(p.x-x,p.y-y)/95);
        p.x-=dx*weight;p.y-=dy*weight;
      }
      const guard=protectEye(id,width,height,corners,group);
      for(let k=0;k<24;k++)guard();
      settleEye(id,width,height,corners,group,stall.array(view-2),stall.array(view-1,Int8Array),true);
      for(const i of verts){
        uv[2*i]=Math.round((ox+clamp(corners[i].x/width,.008,.992))*65535/8);
        uv[2*i+1]=Math.round((oy+clamp(corners[i].y/height,.016,.984))*65535/8);
      }
      group=[];
    }
    for(let i=0;i<index.length;i+=3){
      const a=corners[index[i]];
      if(a.x>0&&a.x<width&&a.y>0&&a.y<height)group.push(index[i],index[i+1],index[i+2]);
      else fit();
    }
    fit();
  }
}
fs.writeFileSync(folder+'fish-stall.glb',stall.file);
