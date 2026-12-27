# Promo images

Images for posts about `@devmoods/ui` on X and other places. Each one is
2400 x 1350 (16:9), and shows real components in one of the example themes.
`collage.png` has all the themes in one image.

Links to devmoods.com use a 1200 x 630 version of the collage with the
package name in the middle. Twitter and Open Graph read the image URL and
alt text from `index.html`. The image lives in `public/social-card.png` so
Vite copies it into the site.

The npm package has only the default theme of these. The others are examples
built with `createTheme`, so do not write that they come with the package. Use
only components in a scene that are in the latest version on npm.

X takes up to four images in one post. Use the collage alone, or the collage
and three others. The rest fit as replies in a thread.

## Alt texts

| Image             | Alt text                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `collage.png`     | Twelve small apps around the words "Same React components. Any theme." Each app has its own look, from a race board and a newspaper to an old desktop. |
| `default.png`     | An invoice app in the default theme: a list with avatars and status badges, a filter, a chart and a ring that shows the goal is close.                 |
| `synthwave.png`   | A music mixer in the Synthwave theme: neon pink sliders, switches and a track list on dark purple.                                                     |
| `porcelain.png`   | A tea shop in the Porcelain theme: a teapot for sale with five stars, a size choice and a counter, next to the shopping bag.                           |
| `wall-street.png` | A stock watchlist in the Wall Street theme: a dense amber table with small charts on black, and a form to buy and sell.                                |
| `melon-soda.png`  | A soda bar in the Melon Soda theme: size and topping choices in mint and cherry red, and a ring that shows the order is almost ready.                  |
| `retro-os.png`    | An old desktop in the Retro OS theme: one gray window copies files and another says the disk is almost full.                                           |
| `art-deco.png`    | A hotel booking in the Art Deco theme: a calendar with eight nights marked in brass on dark green, and the price.                                      |
| `pit-lane.png`    | A race in the Pit Lane theme: the order of the drivers on lap 42 of 58, and the plan for the next pit stop.                                            |
| `clay.png`        | A smart home in the Clay theme: soft gray panels with switches, a light slider and a temperature ring.                                                 |
| `broadsheet.png`  | A newspaper in the Broadsheet theme: a blackletter title, tabs, an article and a form to subscribe.                                                    |
| `blueprint.png`   | A cabin drawing in the Blueprint theme: a white floor plan on blue paper, facts and checkboxes.                                                        |
| `brutalist.png`   | A login page in the Brutalist theme: a code field with thick black boxes, a warning and two questions.                                                 |

## Make them again

```sh
cd e2e/storybook && pnpm install && pnpm exec playwright install chromium && cd ../..
pnpm promo                   # all of them
pnpm promo collage porcelain # only these
pnpm promo card              # only the link preview
```

The first line is only needed once. The fonts come from Google Fonts, so you
need a network.

The scenes are in `src/storybook/promo/scenes.tsx`. To work on them, run
`pnpm start` and open `/promo/`. When a scene changes, take its image, the
collage and the card again. Check the alt texts here and in `index.html`.
