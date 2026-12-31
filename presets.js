export const samples = {
  111: [
    { label: 'Same angle', settings: { radius: 4, base: 2.8, track: 1.6, mode: 1 } },
    { label: 'One center', settings: { radius: 4, base: 2.8, track: 1.6, mode: 0 } },
    { label: 'Wide turn', settings: { radius: 7, base: 2.8, track: 1.6, mode: 0 } },
  ],
  112: [
    { label: 'Equal heights', settings: { a: 6, b: 6, z: 0, view: 0 } },
    { label: 'Slice at 2 cm', settings: { a: 6, b: 6, z: 2, view: 1 } },
    { label: 'Half height', settings: { a: 6, b: 3, z: 0, view: 0 } },
  ],
  99: [
    {
      label: 'Slip',
      settings: {
        tilt: 12,
        drive: 80,
        wear: 30,
      },
    },
    {
      label: 'Level socket',
      settings: {
        tilt: 0,
        drive: 53,
        wear: 0,
      },
    },
  ],
  100: [
    {
      label: 'Sharp peg',
      settings: {
        rounding: 0,
        width: 19.86,
        guide: 0,
      },
    },
    {
      label: 'Rounded peg',
      settings: {
        rounding: 4,
        width: 19.86,
        guide: 0,
      },
    },
  ],
  101: [
    {
      label: '24 sheets',
      settings: {
        pages: 24,
        overlap: 140,
        mu: 0.55,
        flat: 0,
      },
    },
    {
      label: '160 sheets',
      settings: {
        pages: 160,
        overlap: 140,
        mu: 0.55,
        flat: 0,
      },
    },
  ],
  103: [
    {
      label: 'Merge',
      settings: {
        gap: 0,
        slide: 0,
        shift: 0,
      },
    },
    {
      label: 'Overlap',
      settings: {
        gap: 5,
        slide: 0,
        shift: 0,
      },
    },
    {
      label: 'Separate',
      settings: {
        gap: 34,
        slide: 0,
        shift: 0,
      },
    },
  ],
  104: [
    {
      label: 'Pull low',
      settings: {
        angle: 12,
        core: 50,
        pull: 4,
      },
    },
    {
      label: 'Balance',
      settings: {
        angle: 60,
        core: 50,
        pull: 4,
      },
    },
    {
      label: 'Pull high',
      settings: {
        angle: 87,
        core: 50,
        pull: 4,
      },
    },
  ],
  105: [
    {
      label: 'Uncut',
      settings: {
        left: 0,
        right: 0,
        angle: 0,
        hole: 0,
      },
    },
    {
      label: 'Two cuts',
      settings: {
        left: 100,
        right: 100,
        angle: 0,
        hole: 0,
      },
    },
  ],
  106: [
    {
      label: 'Caught',
      settings: {
        gap: 8,
      },
    },
    {
      label: 'Clear',
      settings: {
        gap: 25,
      },
    },
    {
      label: 'Drop',
      settings: {
        gap: 32,
      },
    },
  ],
  107: [
    {
      label: 'Partial',
      settings: {
        position: 87,
        offset: 0,
        moon: 100,
        town: 0,
      },
    },
    {
      label: 'Annular',
      settings: {
        position: 0,
        offset: 0,
        moon: 90,
        town: 0,
      },
    },
    {
      label: 'Total',
      settings: {
        position: 0,
        offset: 0,
        moon: 110,
        town: 0,
      },
    },
  ],
  108: [
    {
      label: 'Centered',
      settings: {
        offset: 0,
        width: 26,
        direction: 0,
      },
    },
    {
      label: 'Over tooth',
      settings: {
        offset: 14,
        width: 26,
        direction: 0,
      },
    },
  ],
  109: [
    {
      label: 'Line',
      settings: {
        pen: 100,
        arm: 0,
        view: 2,
        trails: 2,
      },
    },
    {
      label: 'Ellipse',
      settings: {
        pen: 53,
        arm: 0,
        view: 2,
        trails: 2,
      },
    },
    {
      label: 'Circle',
      settings: {
        pen: 0,
        arm: 0,
        view: 2,
        trails: 2,
      },
    },
  ],
  110: [
    {
      label: '3 folds',
      settings: {
        folds: 3,
        microns: 100,
        cut: 100,
        strip: 0,
      },
    },
    {
      label: '9 folds',
      settings: {
        folds: 9,
        microns: 100,
        cut: 100,
        strip: 0,
      },
    },
  ],
};
