import { writeKnownProblems } from './helpers';

// With UPDATE_KNOWN_PROBLEMS=1 the tests save the problems they find.
// Playwright loads the default export.
// oxlint-disable-next-line import/no-default-export
export default function teardown() {
  if (process.env.UPDATE_KNOWN_PROBLEMS) {
    writeKnownProblems();
  }
}
