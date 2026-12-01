import classnames from 'classnames';

// In its own file, because classnames does not say it is free of side
// effects. Bundlers keep it in every app that loads the file it is
// imported in, so only the files that use `cx` should load it.
// An own value, not a re-export: the build would move a re-export of
// another package into the index.js barrel, which is not 'use client'.
export const cx: typeof classnames = classnames;
