import { readFileSync } from 'node:fs';

// Link previews read the HTML before React runs.
const { head } = new DOMParser().parseFromString(
  readFileSync('index.html', 'utf8'),
  'text/html',
);

function meta(key: string) {
  const attribute = key.startsWith('og:') ? 'property' : 'name';
  const tags = head.querySelectorAll<HTMLMetaElement>(
    `meta[${attribute}="${key}"]`,
  );

  expect(tags, key).toHaveLength(1);
  expect(tags[0].content, key).toMatch(/\S/);

  return tags[0].content;
}

test('Twitter and Open Graph describe the same UI kit without JavaScript', () => {
  expect(meta('twitter:card')).toBe('summary_large_image');
  expect(meta('og:type')).toBe('website');
  expect(meta('og:site_name')).toBe('@devmoods/ui');
  expect(meta('og:title')).toContain('@devmoods/ui');
  expect(meta('twitter:title')).toBe(meta('og:title'));
  expect(meta('og:description')).toBe(meta('description'));
  expect(meta('twitter:description')).toBe(meta('description'));
});

test('the shared HTML leaves the destination of component and guide links alone', () => {
  expect(
    head.querySelector('meta[property="og:url"], link[rel="canonical"]'),
  ).toBeNull();
});

test('both cards point to the public image and describe it', () => {
  const url = meta('og:image');

  expect(url).toBe('https://devmoods.com/social-card.png');
  expect(meta('twitter:image')).toBe(url);
  expect(meta('twitter:image:alt')).toBe(meta('og:image:alt'));

  const png = readFileSync(`public${new URL(url).pathname}`);

  // The first PNG chunk holds the width and height in pixels.
  expect(png.toString('ascii', 1, 4)).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  expect(meta('og:image:type')).toBe('image/png');
  expect(meta('og:image:width')).toBe('1200');
  expect(meta('og:image:height')).toBe('630');
});
