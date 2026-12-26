// Can this browser draw the game? On its own, so the start script (boot3d.ts) can ask without loading the error card and the save rules.
let answer: boolean | null = null;

/** True when a WebGL context can be made (a throwaway canvas, made once per page). */
export function webglAvailable(): boolean {
  answer ??= ask();
  return answer;
}

function ask(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}
