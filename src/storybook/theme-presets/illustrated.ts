import { createTheme } from '../../theme';

// Draw the ornaments once, alongside each palette. A tile works as a CSS
// background both on the fixed page layer and in a narrow gallery preview.
function tile(width: number, height: number, artwork: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${artwork}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// A race number on a cream fairing by day, yellow timing boards at night.
function pitLaneTheme(dark: boolean) {
  const ink = dark ? '#f5f6f7' : '#191b22';
  const surface = dark ? '#17191f' : '#fff9eb';
  const red = dark ? '#ff604b' : '#b7200b';
  const yellow = '#ffcd28';
  const primary = dark ? yellow : red;
  const checker = `conic-gradient(${ink} 25%, transparent 0 50%, ${ink} 0 75%, transparent 0)`;
  const stripe = `linear-gradient(115deg, transparent 52%, ${red} 52% 61%, transparent 61% 62%, ${yellow} 62% 66%, transparent 66% 67%, ${ink} 67%)`;

  return createTheme({
    id: dark ? 'storybook-pit-lane-dark' : 'storybook-pit-lane',
    fonts: {
      base: "'Space Grotesk'",
      heading: "'Racing Sans One', Impact, sans-serif",
    },
    borderRadius: { s: '2px', m: '4px' },
    borders: { width: '2px' },
    button: {
      fontSize: '14px',
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: '0.07em',
      height: { s: '34px', m: '48px', l: '56px' },
      containedShadow: `3px 3px 0 ${dark ? red : ink}`,
      containedActiveShadow: 'inset 0 3px 0 rgba(0, 0, 0, 0.24)',
    },
    colors: {
      base: dark ? '#0b0c10' : yellow,
      baseText: dark ? yellow : ink,
      surface,
      primaryText: ink,
      primary,
      primaryLight: dark ? '#ffe378' : '#c52e13',
      secondary: dark ? red : '#1449ae',
      danger: dark ? '#ff7e87' : '#ae0033',
      warning: yellow,
      success: dark ? '#40e4aa' : '#00604b',
      info: dark ? '#73baff' : '#1449ae',
      gray: dark
        ? {
            '05': '#21242d',
            10: '#2b2f3b',
            20: '#363b49',
            30: '#545969',
            40: '#858998',
            50: '#abb0c1',
            60: '#c6cad5',
            70: '#d5d8e1',
            80: '#e4e6ec',
            90: ink,
            95: '#ffffff',
          }
        : {
            '05': '#f1ebde',
            10: '#e5e0d5',
            20: '#d5d1c8',
            30: '#afada6',
            40: '#787872',
            50: '#53555a',
            60: '#3d4049',
            70: '#30333c',
            80: '#23252f',
            90: ink,
            95: '#0b0c10',
          },
      border: dark ? '#545969' : '#938f85',
      tooltipBackground: ink,
      tooltipText: surface,
      tooltipBorder: ink,
      selection: { background: yellow, text: '#191b22' },
      formsBorderRadius: '2px',
      formsBorderWidth: '2px',
      formsPadding: '11px',
      formsBorder: dark ? '#969ba9' : ink,
      formsBorderHover: primary,
      formsBorderFocus: primary,
      formsBackground: dark ? '#0b0c10' : '#fffefc',
      formsBackgroundHover: dark ? '#21242d' : '#fff5cc',
      formsBackgroundFocus: dark ? '#21242d' : '#fffefc',
      formsText: ink,
      formsShadow: `0 2px 0 ${primary}`,
    },
    shadows: {
      elevation1: `0 0 0 2px ${ink}, 6px 6px ${red}`,
      elevation2: `0 0 0 2px ${ink}, 4px 4px ${yellow}, 8px 8px ${red}`,
    },
    theme: {
      // Racing Sans One has one weight. Synthetic bold closes up the letters.
      heroTitleWeight: 400,
      bodyBackground: `
        repeating-linear-gradient(115deg, transparent 0 9px, ${ink}0a 9px 11px),
        ${surface}`,
      heroBackground: `
        ${checker} left bottom / 20px 20px repeat-x,
        ${stripe} right top / 100% 20px no-repeat,
        linear-gradient(115deg, transparent 55%, ${red}18 55% 64%, transparent 64% 65%, ${yellow}30 65% 69%, transparent 69% 70%, ${ink}0c 70%),
        ${dark ? '#23262f' : '#fff0ca'}`,
    },
  });
}

export const pitLane = pitLaneTheme(false);
export const pitLaneDark = pitLaneTheme(true);

// Cobalt underglaze. Four brush strokes around a gold center, with the
// corner leaves meeting the next tile to make a second flower.
function porcelainTheme(dark: boolean) {
  const blue = dark ? '#96ccff' : '#143f9b';
  const gold = dark ? '#ffd58c' : '#93500f';
  const surface = dark ? '#101e39' : '#fffcf4';
  const ink = dark ? '#ecf4ff' : '#14284a';
  const flower = tile(
    84,
    84,
    `
    <g fill="${blue}" opacity=".055">
      <path fill="none" stroke="${blue}" d="M42 0 84 42 42 84 0 42Z"/>
      ${[0, 90, 180, 270]
        .map(
          (angle) => `
        <g transform="rotate(${angle} 42 42)">
          <path d="M42 36Q21 23 35 19Q38 20 42 11Q46 20 49 19Q63 23 42 36M36 36Q19 35 21 29Q28 28 36 36M0 0Q22 1 17 17Q1 22 0 0"/>
          <circle cx="42" cy="6" r="2.5"/>
        </g>`,
        )
        .join('')}
    </g>
    <circle cx="42" cy="42" r="4" fill="${gold}" opacity=".14"/>`,
  );
  const rim = tile(
    52,
    22,
    `
    <path stroke="${blue}" fill="none" d="M0 2H52M0 20H52M0 11Q13 -5 26 11T52 11"/>
    <path fill="${blue}" d="M3 11Q12 9 13 16Q5 17 3 11M23 11Q14 9 13 16Q21 17 23 11M39 5 45 9 39 13 33 9Z"/>
    <circle fill="${gold}" cx="26" cy="11" r="2.5"/>`,
  );

  return createTheme({
    id: dark ? 'storybook-porcelain-dark' : 'storybook-porcelain',
    fonts: {
      base: "'Source Serif 4', Georgia, serif",
      heading: "'Fraunces', Georgia, serif",
    },
    borderRadius: { s: '5px', m: '14px' },
    button: {
      fontWeight: 600,
      letterSpacing: '0.02em',
      height: { s: '36px', m: '46px', l: '54px' },
      containedShadow:
        'inset 0 0 0 2px var(--colors-surface), 0 0 0 1px var(--colors-primary-text)',
      containedActiveShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.35)',
    },
    colors: {
      base: dark ? '#091428' : '#dceafa',
      baseText: blue,
      surface,
      primaryText: ink,
      primary: blue,
      secondary: gold,
      danger: dark ? '#ff9294' : '#a92435',
      warning: dark ? '#ffca72' : '#cf8314',
      success: dark ? '#75dcc4' : '#006354',
      info: dark ? '#a2bcff' : '#3a4cab',
      gray: dark
        ? {
            '05': '#192b4b',
            10: '#203655',
            20: '#2c4264',
            30: '#486180',
            40: '#7b98b6',
            50: '#adc2dd',
            60: '#c4d6ea',
            70: '#d3e5fa',
            80: '#e2eeff',
            90: ink,
            95: '#f8fbff',
          }
        : {
            '05': '#eef3fa',
            10: '#dfe9f6',
            20: '#cbdcf2',
            30: '#a4bddb',
            40: '#6984a8',
            50: '#455e82',
            60: '#2d4466',
            70: '#20375b',
            80: '#192f52',
            90: ink,
            95: '#081831',
          },
      border: dark ? '#496899' : '#92acd6',
      tooltipBackground: blue,
      tooltipText: surface,
      tooltipBorder: gold,
      selection: { background: '#ffe1a6', text: '#14284a' },
      formsBorderRadius: '6px',
      formsPadding: '11px',
      formsBorder: dark ? '#7b98b6' : '#466591',
      formsBorderHover: blue,
      formsBorderFocus: gold,
      formsBackground: dark ? '#091428' : '#ffffff',
      formsBackgroundHover: dark ? '#172948' : '#f0f6ff',
      formsBackgroundFocus: dark ? '#172948' : '#ffffff',
      formsText: ink,
      formsShadow: `inset 0 0 0 2px ${surface}, inset 0 0 0 3px ${blue}55`,
    },
    shadows: {
      elevation1: `0 0 0 1px ${blue}, 0 0 0 4px ${surface}, 0 0 0 5px ${blue}, 0 10px 20px ${blue}22`,
      elevation2: `0 0 0 1px ${gold}, 0 0 0 4px ${surface}, 0 0 0 6px ${blue}, 0 18px 40px rgba(8, 24, 49, .28)`,
    },
    focusRing: { color: gold, width: '2px' },
    theme: {
      bodyBackground: `${flower} center top, ${surface}`,
      heroBackground: `
        ${rim} center top repeat-x, ${rim} center bottom repeat-x,
        linear-gradient(90deg, ${surface} 5%, transparent 90%),
        ${flower} center, ${dark ? '#1b355f' : '#dceafa'}`,
    },
  });
}

export const porcelain = porcelainTheme(false);
export const porcelainDark = porcelainTheme(true);

// A soda fountain float. The cherries sit in the padding, so the fizz in
// the middle can stay subtle even when the hero wraps onto several lines.
function melonSodaTheme(dark: boolean) {
  const cherry = dark ? '#ff93a9' : '#aa1448';
  const mint = dark ? '#74f3c1' : '#04644e';
  const surface = dark ? '#102e2d' : '#f3fff4';
  const ink = dark ? '#edfff7' : '#153634';
  const bubbles = tile(
    126,
    116,
    `
    <g fill="none" stroke="${mint}" stroke-width="1.6" opacity=".09">
      <circle cx="20" cy="19" r="12"/><circle cx="36" cy="42" r="5"/>
      <circle cx="91" cy="78" r="19"/><circle cx="110" cy="51" r="6"/>
      <circle cx="63" cy="12" r="3"/><circle cx="26" cy="92" r="2"/>
      <path stroke-linecap="round" stroke-width="3" d="M13 18Q14 13 19 12M80 76Q81 69 89 66"/>
    </g>
    <path fill="${cherry}" opacity=".15" d="M66 32Q67 41 73 42Q67 43 66 52Q65 43 59 42Q65 41 66 32"/>`,
  );
  const cherries = tile(
    84,
    30,
    `
    <path stroke="${mint}" stroke-width="2" fill="none" d="M8 21Q16 16 20 4Q17 10 22 19"/>
    <path fill="${mint}" d="M20 6Q26 0 34 7Q30 12 20 6"/>
    <g fill="${cherry}"><circle cx="8" cy="21" r="6.5"/><circle cx="22" cy="19" r="6.5"/></g>
    <g fill="${surface}"><circle cx="6" cy="19" r="1.6"/><circle cx="20" cy="17" r="1.6"/></g>
    <path fill="${mint}" d="M60 9Q61 16 66 17Q61 18 60 25Q59 18 54 17Q59 16 60 9"/>`,
  );

  return createTheme({
    id: dark ? 'storybook-melon-soda-dark' : 'storybook-melon-soda',
    fonts: { base: 'Nunito', heading: "'DynaPuff', 'Fredoka', sans-serif" },
    borderRadius: { s: '14px', m: '28px' },
    button: {
      fontWeight: 800,
      height: { s: '36px', m: '48px', l: '56px' },
      containedShadow: `inset 0 3px 1px rgba(255, 255, 255, .35), inset 0 -4px 2px rgba(0, 0, 0, .16), 0 4px 0 ${cherry}40`,
      containedActiveShadow: 'inset 0 3px 5px rgba(0, 0, 0, .25)',
    },
    colors: {
      base: dark ? '#411831' : '#ffdce2',
      baseText: cherry,
      surface,
      primaryText: ink,
      primary: cherry,
      secondary: mint,
      danger: dark ? '#ff9271' : '#b42614',
      warning: dark ? '#ffda61' : '#db8b00',
      success: mint,
      info: dark ? '#7ad9ff' : '#1561ae',
      gray: dark
        ? {
            '05': '#163c39',
            10: '#1b4744',
            20: '#255754',
            30: '#43726d',
            40: '#79aba2',
            50: '#a3cec4',
            60: '#b9e6d9',
            70: '#c9f0e6',
            80: '#dbfaed',
            90: ink,
            95: '#f7fffc',
          }
        : {
            '05': '#ddf7e9',
            10: '#c8f0dc',
            20: '#ace2c9',
            30: '#82baa5',
            40: '#4c8676',
            50: '#395f57',
            60: '#244d45',
            70: '#20473f',
            80: '#183f38',
            90: ink,
            95: '#092722',
          },
      border: dark ? '#347567' : '#92d6b2',
      tooltipBackground: mint,
      tooltipText: surface,
      tooltipBorder: mint,
      selection: { background: '#ffb7cc', text: '#43162d' },
      formsBorderRadius: '24px',
      formsBorderWidth: '2px',
      formsPadding: '11px',
      formsBorder: dark ? '#79aba2' : '#39816c',
      formsBorderHover: mint,
      formsBorderFocus: cherry,
      formsBackground: dark ? '#0c2425' : '#ffffff',
      formsBackgroundHover: dark ? '#183b35' : '#f2fff9',
      formsBackgroundFocus: dark ? '#0c2425' : '#fff8fc',
      formsText: ink,
      formsShadow: `inset 0 3px 3px ${mint}18, 0 2px 0 ${mint}30`,
    },
    shadows: {
      elevation1: `0 0 0 2px ${mint}66, 0 6px 0 ${mint}30, 0 12px 28px ${mint}20`,
      elevation2: `0 0 0 2px ${cherry}88, 0 6px 0 ${cherry}40, 0 16px 32px rgba(0, 42, 28, .24)`,
    },
    theme: {
      bodyBackground: `${bubbles} center top, ${surface}`,
      heroBackground: `
        ${cherries} center top repeat-x, ${bubbles} center,
        radial-gradient(ellipse at bottom right, ${cherry}30, transparent 60%),
        linear-gradient(135deg, ${surface}, ${dark ? '#13493f' : '#acffda'})`,
    },
  });
}

export const melonSoda = melonSodaTheme(false);
export const melonSodaDark = melonSodaTheme(true);

// The folded sky map in an observatory pocket guide. The same stars are
// printed in violet on pale lilac or lit up against a midnight sky.
function starChartTheme(dark: boolean) {
  const violet = dark ? '#c5acff' : '#5725a4';
  const gold = dark ? '#ffdb88' : '#8c480a';
  const surface = dark ? '#120f29' : '#faf6ff';
  const ink = dark ? '#f6efff' : '#28163f';
  const sky = tile(
    264,
    186,
    `
    <path stroke="${violet}" opacity=".12" fill="none" d="M15 69 56 26 89 39 65 88 15 69M65 88 122 117 140 167 188 156M155 58 183 90 241 68 209 36"/>
    <g fill="${violet}" opacity=".2">
      <circle cx="15" cy="69" r="2"/><circle cx="56" cy="26" r="2.5"/>
      <circle cx="89" cy="39" r="1.5"/><circle cx="122" cy="117" r="2"/>
      <circle cx="140" cy="167" r="1.5"/><circle cx="188" cy="156" r="2.5"/>
      <circle cx="155" cy="58" r="2"/><circle cx="183" cy="90" r="1.5"/>
      <circle cx="209" cy="36" r="1.5"/><circle cx="31" cy="146" r="1.5"/>
    </g>
    <path fill="${gold}" opacity=".2" d="M65 78 67 86 73 88 67 90 65 98 63 90 57 88 63 86ZM241 60 243 66 248 68 243 70 241 76 239 70 234 68 239 66Z"/>`,
  );
  const phases = tile(
    192,
    28,
    `
    <path stroke="${gold}" d="M0 14H28M164 14H192"/>
    <g fill="${gold}">
      <circle cx="96" cy="14" r="9"/>
      <path d="M76 7a7 7 0 0 0 0 14ZM116 7a7 7 0 0 1 0 14Z"/>
      <path d="M59 8a6 6 0 0 0 0 12q-7 -6 0 -12M133 8a6 6 0 0 1 0 12q7 -6 0 -12"/>
      <path d="M39 8 41 14 39 20 37 14ZM153 8 155 14 153 20 151 14Z"/>
    </g>`,
  );

  return createTheme({
    id: dark ? 'storybook-star-chart-dark' : 'storybook-star-chart',
    fonts: { base: "'DM Sans'", heading: "'Cinzel', Georgia, serif" },
    borderRadius: { s: '8px', m: '18px' },
    button: {
      fontWeight: 700,
      fontSize: '14px',
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
      height: { s: '36px', m: '46px', l: '54px' },
      containedShadow: `0 0 0 2px ${surface}, 0 0 0 3px ${gold}, 0 0 16px ${violet}66`,
      containedActiveShadow: `inset 0 0 0 2px ${gold}`,
    },
    colors: {
      base: dark ? '#090820' : '#e6dcff',
      baseText: violet,
      surface,
      primaryText: ink,
      primary: violet,
      secondary: gold,
      danger: dark ? '#ff8ca6' : '#a11a43',
      warning: dark ? '#ffcb63' : '#e69627',
      success: dark ? '#70dcce' : '#006b67',
      info: dark ? '#8dbcff' : '#2d47a8',
      gray: dark
        ? {
            '05': '#211c40',
            10: '#2a234b',
            20: '#392f5c',
            30: '#514574',
            40: '#9384b9',
            50: '#bab1d8',
            60: '#d4caef',
            70: '#ddd4fa',
            80: '#e6deff',
            90: ink,
            95: '#fefaff',
          }
        : {
            '05': '#ede7fa',
            10: '#e3daf7',
            20: '#d5c7ef',
            30: '#b7a3d7',
            40: '#8773a6',
            50: '#5c487d',
            60: '#443062',
            70: '#392555',
            80: '#301f49',
            90: ink,
            95: '#19082b',
          },
      border: dark ? '#5e4e91' : '#bca7d6',
      tooltipBackground: ink,
      tooltipText: surface,
      tooltipBorder: gold,
      selection: { background: violet, text: surface },
      formsBorderRadius: '12px',
      formsPadding: '11px',
      formsBorder: dark ? '#9384b9' : '#796397',
      formsBorderHover: violet,
      formsBorderFocus: violet,
      formsBackground: dark ? '#0d0922' : '#fffcff',
      formsBackgroundHover: dark ? '#201836' : '#f4edff',
      formsBackgroundFocus: dark ? '#201836' : '#fffcff',
      formsText: ink,
      formsShadow: `0 0 0 3px ${violet}10, inset 0 2px 5px ${violet}16`,
    },
    shadows: {
      elevation1: `0 0 0 1px ${gold}99, 0 0 32px ${violet}33`,
      elevation2: `0 0 0 1px ${gold}, 0 0 48px ${violet}44, 0 16px 48px rgba(18, 15, 41, .32)`,
    },
    theme: {
      bodyBackground: `${sky} center top, radial-gradient(ellipse at top right, ${violet}10, transparent 65%), ${surface}`,
      heroBackground: `
        ${phases} center top repeat-x, ${sky} center,
        repeating-radial-gradient(circle at 90% 110%, transparent 0 54px, ${gold}14 54px 55px),
        radial-gradient(ellipse at bottom right, ${dark ? '#362360' : '#d4c2ff'}, ${surface} 76%)`,
    },
  });
}

export const starChart = starChartTheme(false);
export const starChartDark = starChartTheme(true);
