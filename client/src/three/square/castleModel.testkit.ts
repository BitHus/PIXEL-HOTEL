// For the tests: the castle's file without its picture (node cannot decode it).
import { readFileSync } from 'node:fs';
import { readPlainGlb } from '../animals/beastRig.testkit.ts';
import { castlePieces, type CastleFile } from './castleModel3d.ts';

export const readCastle = async (): Promise<CastleFile> => castlePieces((await readPlainGlb(readFileSync(new URL('../../assets/models/castle.glb', import.meta.url)))).scene);
