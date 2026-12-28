import type { SaveStorage } from './saveStorage.ts';

// Like the account session, these device-only keys use the 3D storage prefix.
export const LEGACY_HOTEL_PICTURE_KEY = 'hotelPicture';
export const HOTEL_PICTURE_KEY = 'hotelPicture:v2';

export function clearHotelPicture(storage: SaveStorage): void {
  storage.remove(LEGACY_HOTEL_PICTURE_KEY);
  storage.remove(HOTEL_PICTURE_KEY);
}
