/* Shared contract between the game layer (sim.ts, main.ts) and the 3D layer (render.ts), v1.0.
   Character looks use the wardrobe in public/models/mobile/catalog.json (MPFB / MakeHuman CC0 bodies, see ATTRIBUTION.md).
   The venue is public/models/mobile/venue.glb: 22 x 41 m, stage north, island bar in the middle, door south-east. */

export type Body = 'female' | 'male';
/** Wardrobe ids per body, same names as catalog.json items. '' = none. */
export const WARDROBE = {
  female: {
    hair: ['bob', 'long', 'ponytail', 'braid'],
    top: ['blouse', 'camisole', 'dress', 'shirt'],          // dress covers the legs too: bottom is ignored
    bottom: ['jeans', 'trousers', 'pencil_skirt', 'mini_skirt'],
    shoes: ['loafers', 'boots', 'sneakers'],
    acc: ['earrings_hoops', 'glasses_frames', 'necklace_chain', 'watch_gold'],
  },
  male: {
    hair: ['short', 'crop', 'afro'],
    top: ['blazer', 'shirt', 'tee'],
    bottom: ['suit_trousers', 'trousers', 'jeans'],
    shoes: ['loafers', 'boots', 'sneakers'],
    acc: ['earrings_studs', 'glasses_frames', 'necklace_chain', 'watch_gold'],
  },
} as const;
export const HAIR_COLORS = ['#1b1512', '#3b2416', '#6b4428', '#c9a15b', '#d8d2c8', '#7a3b1e', '#f25cc1'];
/** Optional tint for the top (multiplied over its texture). '' = original fabric colour. */
export const TOP_TINTS = ['', '#f95a99', '#4cc9f0', '#9b7bff', '#ffc24b', '#1d1d22', '#f3effa'];

export interface CharLook {
  body: Body; hair: string; hairColor: string; top: string; topTint: string; bottom: string; shoes: string; acc: string[];
}
export const DEFAULT_LOOK: CharLook = { body: 'female', hair: 'bob', hairColor: '#1b1512', top: 'blouse', topTint: '', bottom: 'trousers', shoes: 'loafers', acc: ['earrings_hoops'] };

/** Where the CEO avatar can stand during the night. Each zone changes the sim (see sim.ts ZONE_FX). */
export type ZoneId = 'door' | 'bar' | 'dance' | 'lounge' | 'vip';
/** Venue upgrades bought during the day. Locked areas render dark with a rope and a LOCKED tag. */
export interface Upgrades { lounge: boolean; vip: boolean; lights: boolean }
/** World pins for alerts, anchored to venue places instead of coordinates. */
export type PinAt = 'bar' | 'door' | 'office';
