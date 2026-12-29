// The one shared detail texture (21 layers of 256 x 256: slope x, slope y, shade, thread) and the shader lines that lay it on a doll's cloth.
// It loads the first time a detailed doll is drawn; until then the cloth is plain. Without Proportions.detail nothing here runs or downloads.
import * as THREE from 'three';
import { DETAIL } from './detail.ts';

const N = 256;
const LAYERS = Object.keys(DETAIL).length;
/** How deep a layer's relief is. */
const DEEP: Partial<Record<keyof typeof DETAIL, number>> = { skin: 0.5, linen: 3, wool: 3.5, leather: 3.5, boot: 4, metal: 6, quilt: 9, hem: 6, strap: 5, patch: 4, rope: 7, brocade: 3, fur: 5, knit: 6, twill: 2.2, seam: 4, wood: 6, glaze: 1.5, scale: 6, silk: 1.2, vein: 3 };

let tex: THREE.DataArrayTexture | null = null;
function detailTexture(): THREE.DataArrayTexture {
  if (tex) return tex;
  const data = new Uint8Array(N * N * 4 * LAYERS);
  // flat, neutral (shade 1 = 255 / 1.4), no thread
  for (let i = 0; i < data.length; i += 4) data.set([128, 128, 182, 0], i);
  const t = (tex = new THREE.DataArrayTexture(data, N, N, LAYERS));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  if (typeof document === 'undefined') return t;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = N * 3;
    c.height = N * LAYERS;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const at = (x: number, y: number, k: number): number => px[(k * N + ((y + N) % N)) * N * 3 * 4 + ((x + N) % N) * 4]!;
    Object.keys(DETAIL).forEach((name, k) => {
      const deep = DEEP[name as keyof typeof DETAIL] ?? 3;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const o = (k * N * N + y * N + x) * 4;
        const row = (k * N + y) * N * 3 * 4;
        data[o] = Math.max(0, Math.min(255, 128 + (at(x - 1, y, k) - at(x + 1, y, k)) * deep * 0.25));
        data[o + 1] = Math.max(0, Math.min(255, 128 + (at(x, y - 1, k) - at(x, y + 1, k)) * deep * 0.25));
        data[o + 2] = px[row + (N + x) * 4]!;
        data[o + 3] = px[row + (2 * N + x) * 4]!;
      }
    });
    t.needsUpdate = true;
  };
  img.src = new URL('./doll-detail.webp', import.meta.url).href;
  return t;
}

/** Adds the detail to a standard material: shade and thread on the colour, relief on the normal, a little shine on leather and fine cloth. */
export function addDetail(sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }): void {
  sh.uniforms.detailMap = { value: detailTexture() };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 detail;\nvarying vec3 vDetail;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDetail = detail;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform highp sampler2DArray detailMap;\nvarying vec3 vDetail;')
    .replace('#include <color_fragment>', `#include <color_fragment>
  float dLayer = floor(vDetail.z + 0.5);
  vec4 dTex = texture(detailMap, vec3(vDetail.xy, dLayer));
  diffuseColor.rgb *= dTex.b * 1.4;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.63, 0.5, 0.31), dTex.a);`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  if (dLayer == 3.0 || dLayer == 8.0) roughnessFactor = mix(0.72, 0.5, dTex.b);
  if (dLayer == 11.0) roughnessFactor = 0.62;
  if (dLayer == 17.0 || dLayer == 18.0) roughnessFactor = 0.42;
  if (dLayer == 19.0) roughnessFactor = 0.5;`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 dP1 = dFdx(-vViewPosition);
    vec3 dP2 = dFdy(-vViewPosition);
    vec2 dU1 = dFdx(vDetail.xy);
    vec2 dU2 = dFdy(vDetail.xy);
    vec3 dA = cross(dP2, normal);
    vec3 dB = cross(normal, dP1);
    vec3 dT = dA * dU1.x + dB * dU2.x;
    vec3 dN = dA * dU1.y + dB * dU2.y;
    float dK = max(dot(dT, dT), dot(dN, dN));
    vec2 dS = (dTex.rg - 0.502) * 2.0;
    if (dK > 0.0) normal = normalize(normal + (dT * dS.x + dN * dS.y) * inversesqrt(dK));
  }`);
}
