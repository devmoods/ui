const warned = new Set<string>();

/**
 * Cleans a language tag. Tags from other systems often use `_`, like
 * `en_US`. A tag that is still not valid gives `undefined`, so the
 * components use their defaults, and one bad value does not break the app.
 */
export function toLanguageTag(locale: string | undefined) {
  if (!locale) {
    return undefined;
  }
  try {
    return Intl.getCanonicalLocales(locale.replace(/_/g, '-'))[0];
  } catch {
    // Once per tag, not once per component that gets it.
    if (process.env.NODE_ENV !== 'production' && !warned.has(locale)) {
      warned.add(locale);
      // oxlint-disable-next-line no-console
      console.warn(
        `@devmoods/ui: "${locale}" is not a language tag. Use one like "nb-NO".`,
      );
    }
    return undefined;
  }
}
