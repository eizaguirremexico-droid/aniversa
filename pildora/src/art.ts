// Renders 3D hechos en Blender (ver art/render.py).
export const art = {
  tile: {
    pill: require('../assets/3d/tile-pill.png'),
    placebo: require('../assets/3d/tile-placebo.png'),
    hole: require('../assets/3d/tile-hole.png'),
    flat: require('../assets/3d/tile-flat.png'),
    bandPlacebo: require('../assets/3d/tile-band-placebo.png'),
    bandHole: require('../assets/3d/tile-band-hole.png'),
  },
  /** Objeto que acompaña a cada estado del día. */
  mood: {
    wait: require('../assets/3d/clock.png'),
    due: require('../assets/3d/bell.png'),
    done: require('../assets/3d/check.png'),
    rest: require('../assets/3d/moon.png'),
  },
  capsules: [require('../assets/3d/capsule-coral.png'), require('../assets/3d/capsule-lilac.png'), require('../assets/3d/capsule-green.png')],
  hero: require('../assets/3d/hero-blister.png'),
} as const;
