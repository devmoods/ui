// This entry is bundled by the benchmark config to remove Vite module-runner
// getters from the measured library internals. It is not a package export.
export { fixtureFactories } from './fixtures';
export { isDeepEqual } from '../../utils';
export { computeWorkingValues } from '../computeWorkingValues';
export { hasErrors } from '../errors';
export {
  createSchemaValidator,
  mergeObjectSchemas,
  resolveBaseSchema,
} from '../jsonschema/validator';
