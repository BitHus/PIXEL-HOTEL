// looks.ts reads game code that imports pictures and models (Vite gives their address); plain node gets an empty address.
import { registerHooks } from 'node:module';
registerHooks({ load: (url, ctx, next) => (/\.(webp|png|glb|css|svg)(\?.*)?$/.test(url) ? { format: 'module', source: "export default ''", shortCircuit: true } : next(url, ctx)) });
