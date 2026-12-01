// Color helpers that do not need the theme. In their own file, so a
// component that only uses these does not load theme.tsx, which creates
// the default theme and React contexts when it loads.

export function adjustColor(color: string, amount: number) {
  const rgba = parseHexColor(color);
  if (rgba == null) {
    if (amount === 0) {
      return color;
    }

    const target = amount > 0 ? 'white' : 'black';
    const percentage = Math.min(100, (Math.abs(amount) / 255) * 100);
    return `color-mix(in srgb, ${color}, ${target} ${+percentage.toFixed(2)}%)`;
  }

  const [r, g, b, a] = rgba;
  const adjustChannel = (channel: number) =>
    Math.round(Math.min(255, Math.max(0, channel + amount)));
  const channels = [adjustChannel(r), adjustChannel(g), adjustChannel(b)];
  const alpha = a === 1 ? [] : [Math.round(a * 255)];
  return `#${[...channels, ...alpha]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function parseHexColor(hex: string) {
  if (hex.startsWith('#')) {
    hex = hex.slice(1);
  }

  if (!/^(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(hex)) {
    return null;
  }

  let [r, g, b, a] = [0, 0, 0, 1];
  // #fff
  if (hex.length === 3) {
    r = parseInt(`${hex[0]}${hex[0]}`, 16);
    g = parseInt(`${hex[1]}${hex[1]}`, 16);
    b = parseInt(`${hex[2]}${hex[2]}`, 16);
    a = 1;
  }
  // #ffff
  else if (hex.length === 4) {
    r = parseInt(`${hex[0]}${hex[0]}`, 16);
    g = parseInt(`${hex[1]}${hex[1]}`, 16);
    b = parseInt(`${hex[2]}${hex[2]}`, 16);
    a = parseInt(`${hex[3]}${hex[3]}`, 16);
    a = +(a / 255).toFixed(3);
  }
  // #ffffff
  else if (hex.length === 6) {
    r = parseInt(`${hex[0]}${hex[1]}`, 16);
    g = parseInt(`${hex[2]}${hex[3]}`, 16);
    b = parseInt(`${hex[4]}${hex[5]}`, 16);
    a = 1;
  }
  // #ffffffff. The regex above allows no other length.
  else {
    r = parseInt(`${hex[0]}${hex[1]}`, 16);
    g = parseInt(`${hex[2]}${hex[3]}`, 16);
    b = parseInt(`${hex[4]}${hex[5]}`, 16);
    a = parseInt(`${hex[6]}${hex[7]}`, 16);
    a = +(a / 255).toFixed(3);
  }
  return [r, g, b, a] as const;
}
