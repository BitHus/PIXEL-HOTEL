// Shared by shop shelves and owned stacks. A filter never grants an item or makes it purchasable.
const common = ['planks', 'birch_planks', 'oak_log', 'plank_stairs', 'oak_stairs', 'landing_stairs', 'lantern_block', 'cobblestone'];
export const BUILD_STYLES: { name: 'Bridge' | 'Cabin'; ids: readonly string[] }[] = [
  { name: 'Bridge', ids: ['dock_planks', 'rope_post', 'plank_fence', 'stone_slab', 'stone', 'sea_brick', ...common] },
  { name: 'Cabin', ids: ['half_timber', 'limewash', 'roof_tiles', 'slate_roof', 'wood_shingles', 'thatch', 'brick', 'glass',
    'window_pane', 'leaded_window', 'toy_door', 'campfire_block', ...common] },
];
