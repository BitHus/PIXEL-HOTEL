// For the tests: the hotel's file without its picture (node cannot decode it).
import { readFileSync } from 'node:fs';
import { readPlainGlb } from '../animals/beastRig.testkit.ts';
import { hotelPieces, type HotelFile } from './hotelModel3d.ts';

export const readHotel = async (): Promise<HotelFile> => hotelPieces((await readPlainGlb(readFileSync(new URL('../../assets/models/hotel.glb', import.meta.url)))).scene);
