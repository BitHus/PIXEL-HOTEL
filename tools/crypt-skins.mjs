/** node tools/crypt-skins.mjs <codex-wachtrij>. Bake rigid Blender pieces into
 * one skin per foe. Vertices stay in local joint space (identity inverses),
 * even for shards whose starting transform is singular. A source without clips (the book stack) becomes a plain geometry. */
import * as T from 'three';
import fs from 'node:fs';
import path from 'node:path';

for (const [source, name] of [['beweging/urnling', 'urnling'], ['beweging/gutterling/gutterling', 'gutterling'], ['cryptatelier/bijtboek', 'biteBook'], ['cryptatelier/inktgeest', 'inkSpirit'], ['cryptatelier/boeken', 'bookStack']]) {
  const bytes = fs.readFileSync(path.join(process.argv[2], source + '.glb'));
  const end = 20 + bytes.readUInt32LE(12);
  const g = JSON.parse(bytes.subarray(20, end));
  function data(index) {
    const a = g.accessors[index], view = g.bufferViews[a.bufferView];
    const Type = {5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array}[a.componentType];
    if (view.byteStride || a.sparse || !Type) throw Error('Unsupported accessor');
    return new Type(bytes.buffer, bytes.byteOffset + end + 8 + (view.byteOffset || 0) + (a.byteOffset || 0),
      a.count * ({SCALAR:1,VEC3:3,VEC4:4}[a.type]));
  }
  const bones = g.nodes.map(n => {
    const bone = new T.Bone();
    bone.name = T.PropertyBinding.sanitizeNodeName(n.name);
    if (n.translation) bone.position.fromArray(n.translation);
    if (n.rotation) bone.quaternion.fromArray(n.rotation);
    if (n.scale) bone.scale.fromArray(n.scale).clampScalar(0.00001, Infinity);
    return bone;
  });
  const geometry = new T.BufferGeometry();
  const positions = [], normals = [], colors = [], joints = [], weights = [], indices = [];
  g.nodes.forEach((node, i) => {
    for (const child of node.children ?? []) bones[i].add(bones[child]);
    if (node.mesh == null) return;
    for (const p of g.meshes[node.mesh].primitives) {
      const base = positions.length / 3;
      for (const index of data(p.indices)) indices.push(base + index);
      const xyz = data(p.attributes.POSITION);
      positions.push(...xyz);
      normals.push(...data(p.attributes.NORMAL));
      // COLOR_0 may be RGB or RGBA, floats or whole numbers (then a share of the largest one).
      const paint = p.attributes.COLOR_0 == null ? null : data(p.attributes.COLOR_0);
      const step = paint ? paint.length / (xyz.length / 3) : 3;
      const top = paint instanceof Uint16Array ? 65535 : paint instanceof Uint8Array ? 255 : 1;
      const tint = g.materials[p.material].pbrMetallicRoughness.baseColorFactor ?? [1,1,1];
      for (let j = 0; j < xyz.length; j++) colors.push((paint ? paint[Math.floor(j / 3) * step + j % 3] / top : 1) * tint[j % 3]);
      for (let j = 0; j < xyz.length; j += 3) {
        joints.push(i,0,0,0);
        weights.push(1,0,0,0);
      }
    }
  });
  if (indices.length / 3 > 2500) throw Error(name);
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals,3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors,3));
  if (!g.animations) {
    const json = JSON.stringify(geometry.toJSON(), (_, v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);
    fs.writeFileSync('client/src/three/crypt/' + name + '.json', json);
    console.log(name, indices.length / 3, json.length);
    continue;
  }
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights,4));
  const skin = new T.SkinnedMesh(geometry,new T.MeshStandardMaterial({vertexColors:true}));
  skin.name = name;
  for (const i of g.scenes[0].nodes) skin.add(bones[i]);
  skin.bind(new T.Skeleton(bones,bones.map(() => new T.Matrix4())),new T.Matrix4());
  skin.animations = g.animations.map(a => {
    const tracks = [];
    for (const {target, sampler} of a.channels) {
      const s = a.samplers[sampler];
      const prop = {translation:'position', rotation:'quaternion', scale:'scale', weights:'morphTargetInfluences'}[target.path];
      const morph = target.path === 'weights';
      const trackName = morph ? '.' + prop + '[' + target.node + ']' : bones[target.node].name + '.' + prop;
      const Track = morph ? T.NumberKeyframeTrack : target.path === 'rotation' ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
      const values = data(s.output).slice();
      tracks.push(new Track(trackName,data(s.input),values,s.interpolation === 'STEP' ? T.InterpolateDiscrete : T.InterpolateLinear));
    }
    if (name === 'urnling' && a.name === 'death') {
      // The lid rolls off its edge during the last bounce. Keep the rim on the floor.
      const rot = tracks.find(t => t.name === 'lid.quaternion');
      const pos = tracks.find(t => t.name === 'lid.position');
      const cap = bones.find(b => b.name === 'cap');
      const points = [];
      for (let i=0;i<joints.length;i+=4) if (bones[joints[i]] === cap)
        points.push(new T.Vector3().fromArray(positions,3*i/4).add(cap.position));
      for (let f=24;f<rot.times.length;f++) {
        const q = new T.Quaternion().fromArray(rot.values,4*f).slerp(new T.Quaternion(),Math.min(1,(f-24)/6));
        q.toArray(rot.values,4*f);
        const low = Math.min(...points.map(p => p.clone().applyQuaternion(q).y));
        pos.values[3*f+1] = -low + 0.049*Math.sin(Math.PI*Math.min(1,(f-24)/5));
      }
    }
    return new T.AnimationClip(a.name,-1,tracks).optimize();
  });
  skin.updateMatrixWorld(true);
  const json = JSON.stringify(skin.toJSON(),(_,v) => typeof v === 'number' ? Math.round(v*1e6)/1e6 : v);
  fs.writeFileSync('client/src/three/crypt/' + name + '.json', json);
  console.log(name, indices.length/3, json.length);
}

