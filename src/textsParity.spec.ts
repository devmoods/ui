// The translations must say the same things as the English texts, so they
// can not drift when a text is added or changed.
import {
  type ComponentTexts,
  enTexts,
  nbTexts,
  nnTexts,
  type PluralText,
} from './texts';

type Text = Required<ComponentTexts>[keyof ComponentTexts];

const names = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

const isPlural = (text: Text): text is PluralText => typeof text !== 'string';

// The names a text takes. A plural form can leave one out, like "One row"
// without `{count}`, so the names of all forms count.
const namesOf = (text: Text) =>
  isPlural(text)
    ? [
        ...new Set(Object.values(text).flatMap((form) => names(form ?? ''))),
      ].sort()
    : names(text);

const translations = [
  ['en', enTexts],
  ['nb', nbTexts],
  ['nn', nnTexts],
] as const;

const keys = Object.keys(enTexts) as (keyof ComponentTexts)[];

test('finds the texts', () => {
  expect(keys.length).toBeGreaterThan(50);
  expect(namesOf(enTexts['pagination.range'])).toEqual(['from', 'to', 'total']);
  expect(namesOf(enTexts['rating.stars'])).toEqual(['count']);
});

describe.each(translations)('%s', (locale, texts) => {
  test('has the same texts as English', () => {
    expect(Object.keys(texts).sort()).toEqual([...keys].sort());
  });

  test('takes the same names in {} as English', () => {
    const different = keys.filter(
      (key) => namesOf(texts[key]).join() !== namesOf(enTexts[key]).join(),
    );

    expect(different).toEqual([]);
  });

  test('has plurals where English has them', () => {
    const different = keys.filter(
      (key) => isPlural(texts[key]) !== isPlural(enTexts[key]),
    );

    expect(different).toEqual([]);
  });

  test('has every plural form the language uses', () => {
    const { pluralCategories } = new Intl.PluralRules(locale).resolvedOptions();
    const missing = keys.flatMap((key) => {
      const text = texts[key];
      return isPlural(text)
        ? pluralCategories
            .filter((category) => text[category] == null)
            .map((category) => `${key}.${category}`)
        : [];
    });

    expect(missing).toEqual([]);
  });
});
