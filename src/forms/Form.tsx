import {
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  type ComponentType,
  type ReactNode,
  type SyntheticEvent,
} from 'react';

import { computeWorkingValues } from './computeWorkingValues';
import {
  FormRendererContext,
  FormValuesContext,
  RevealErrorsContext,
  type UpdateFn,
  UpdateValuesContext,
  type ValueUpdater,
  useFormConfig,
} from './context';
import { hasErrors } from './errors';
import {
  type JsonPointerOrString,
  type SchemaValidator,
  createSchemaValidator,
  updateObjectValueAtPath,
} from './jsonschema';
import {
  type ErrorMessage,
  type Errors,
  type FieldChangeEvent,
  type FieldProps,
  type FormBaseSchema,
  type FormRendererProps,
  type ObjectSchema,
  type Schema,
  type SchemaValueType,
  type SubmissionState,
  type SubmitHandler,
} from './types';
import { orderProperties } from './utils';

import { isDeepEqual } from '../utils';

/**
 * @private
 */
interface State<T extends FormBaseSchema> {
  values: SchemaValueType<T>;
  errors: Errors<T>;
  submissionState: SubmissionState;
  steps: ObjectSchema[];
  submissionErrors: { [key: string]: ErrorMessage };
  revealAllErrors: boolean;
  // The last `initialValues` prop, to notice when it changes.
  initialValues: FormProps<T>['initialValues'];
  // True after the first value change. From then on, new `initialValues`
  // are not applied, so the user's input is kept.
  dirty: boolean;
}

export interface FormProps<T extends FormBaseSchema> {
  /**
   * Name of the form. This should be globally unique
   * on a page like any HTML form.
   */
  name?: string;
  /**
   * An object containing initial values for the form.
   * This may for example be data from sessionStorage.
   *
   * If it changes before any value in the form is changed, the form starts
   * over with the new values. This lets values that load after the first
   * render, like data from storage, fill the form.
   */
  initialValues?: Partial<SchemaValueType<T>> | null | undefined;
  /**
   * The base JSON Schema schema of the form.
   *
   * The form form accepts a limited subset
   * of JSON Schema Draft-07
   *
   * @see https://json-schema.org/draft-07/json-schema-release-notes.html
   */
  schema: T | T[];
  /**
   * The submit handler of the form.
   *
   * To signal a failed submission (e.g. rejected by the server or isValid=false)
   * you should either `throw` an error or `return false` from this handler.
   *
   * Note that *you must explicitly* handle the `isValid` flag provided to this
   * handler correctly:
   *
   * ```tsx
   * if (!isValid) {
   *   throw new SubmissionError()
   * }
   * ```
   */
  onSubmit?: SubmitHandler<T>;
  /**
   * A callback that is called whenever a form value changes.
   * This can be used to save data in sessionStorage.
   */
  onFormValuesChanged?: (values: SchemaValueType<T>) => void;
  /**
   * The form renderer React component.
   */
  component?: ComponentType<FormRendererProps<T>>;
  /**
   * Form render-callback.
   * Can be used instead of `component`, and will take presedence if both are given.
   */
  render?: (props: FormRendererProps<T>) => ReactNode;

  /**
   * Simple react element.
   */
  element?: ReactNode;
  /**
   * Mark the form as disabled
   *
   * Change handlers will not do anything in this mode.
   */
  disabled?: boolean;
}

export class SubmissionError<T extends { [key: string]: any }> extends Error {
  errors: T;
  constructor(errors: T) {
    super('SubmissionError');
    this.errors = errors;
  }
}

// Better minification than strings and enums
const ClearSubmissionState = 1;
const SchemaChanged = 2;
const SubmitStarted = 4;
const SubmitDone = 5;
const SubmitFailed = 6;
const SetRevealAllErrors = 7;
const UpdateValues = 8;
const InitialValuesChanged = 9;

type Action<T extends FormBaseSchema> =
  | { type: typeof ClearSubmissionState }
  | { type: typeof SchemaChanged }
  | { type: typeof SubmitStarted }
  | { type: typeof SubmitDone }
  | { type: typeof SubmitFailed; error: Error }
  | { type: typeof SetRevealAllErrors; value: boolean }
  | {
      type: typeof UpdateValues;
      path: JsonPointerOrString;
      updater: UpdateFn<SchemaValueType<T>>;
    }
  | {
      type: typeof InitialValuesChanged;
      initialValues: FormProps<T>['initialValues'];
    };

const defaultInitialValues = {};

function useFormName(name: string | null | undefined) {
  const id = useId();
  return name || id;
}

export function useForm<T extends FormBaseSchema>({
  name: customName,
  initialValues = defaultInitialValues,
  schema,
  disabled,
  onSubmit,
  onFormValuesChanged,
}: Omit<FormProps<T>, 'component' | 'render'>) {
  const getValidator = useConfiguredValidator();
  const name = useFormName(customName);

  function reducer(state: State<T>, action: Action<T>): State<T> {
    // eslint-disable-next-line @typescript-eslint/no-shadow
    function recompute(state: State<T>): State<T> {
      const nextState = computeWorkingValues(
        schema,
        state.values,
        false,
        getValidator(),
      );

      let stepsChanged = true;
      if (isDeepEqual(nextState.steps, state.steps)) {
        stepsChanged = false;
        nextState.steps = state.steps;
      }

      let valuesChanged = true;
      if (isDeepEqual(nextState.values, state.values)) {
        valuesChanged = false;
        nextState.values = state.values;
      }

      let errorsChanged = true;
      if (isDeepEqual(nextState.errors, state.errors)) {
        errorsChanged = false;
        nextState.errors = state.errors;
      }

      if (!stepsChanged && !valuesChanged && !errorsChanged) {
        return state;
      }

      return {
        ...state,
        ...nextState,
      };
    }

    switch (action.type) {
      case ClearSubmissionState: {
        return {
          ...state,
          submissionState: 'not-submitted',
          submissionErrors: {},
          revealAllErrors: false,
        };
      }
      case SchemaChanged: {
        return recompute(state);
      }
      case SubmitStarted: {
        return {
          ...state,
          submissionState: 'submitting',
        };
      }
      case SubmitDone: {
        return {
          ...state,
          submissionState: 'submitted',
        };
      }
      case SubmitFailed: {
        const error = action.error;
        return {
          ...state,
          submissionState: 'failed',
          submissionErrors:
            error instanceof SubmissionError ? error.errors : {},
          revealAllErrors: true,
        };
      }
      case SetRevealAllErrors: {
        return {
          ...state,
          revealAllErrors: action.value,
        };
      }
      case InitialValuesChanged: {
        if (state.dirty) {
          return { ...state, initialValues: action.initialValues };
        }
        return recompute({
          ...state,
          initialValues: action.initialValues,
          values: (action.initialValues ?? {}) as SchemaValueType<T>,
        });
      }
      case UpdateValues: {
        return recompute({
          ...state,
          dirty: true,
          values: updateObjectValueAtPath(
            state.values,
            action.path,
            action.updater,
          ),
        });
      }
      /* v8 ignore next 2 */
      default:
        return state;
    }
  }

  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const [state, dispatch] = useReducer(reducer, undefined, () => {
    const { steps, errors, values } = computeWorkingValues(
      schema,
      initialValues,
      false,
      getValidator(),
    );

    return {
      values,
      steps,
      touched: {},
      errors,
      submissionState: 'not-submitted',
      submissionErrors: {},
      revealAllErrors: false,
      initialValues,
      dirty: false,
    } as State<T>;
  });

  // Adjust the state during render, so new values show without a flash.
  if (!isDeepEqual(initialValues, state.initialValues)) {
    dispatch({ type: InitialValuesChanged, initialValues });
  }

  useEffect(() => {
    onFormValuesChanged?.(state.values);
  }, [state.values, onFormValuesChanged]);

  useEffect(() => {
    dispatch({ type: SchemaChanged });
  }, [schema]);

  const revealAllErrors = useCallback((value: boolean) => {
    dispatch({ type: SetRevealAllErrors, value });
  }, []);

  const updateValues = useCallback<ValueUpdater>((jsonPointer, updater) => {
    dispatch({ type: UpdateValues, path: jsonPointer, updater });
  }, []);

  const handleChange = useCallback(
    (e: FieldChangeEvent) => {
      /* v8 ignore next 3 */
      if (disabled) {
        return;
      }

      const { name: fieldName, value } = e.target;
      updateValues('', (values) => ({
        ...values,
        [fieldName]: value,
      }));
    },
    [disabled, updateValues],
  );

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    /* v8 ignore next 3 */
    if (!mounted.current) {
      return;
    }

    /* v8 ignore next 3 */
    if (disabled) {
      return;
    }

    e.preventDefault?.();

    dispatch({ type: SubmitStarted });

    const { errors, values } = computeWorkingValues(
      schema,
      state.values,
      true,
      getValidator(),
    );

    const isValid = !hasErrors(errors);

    try {
      const result = await onSubmit?.({
        values,
        errors,
        isValid,
      });

      if (result === false) {
        throw new SubmissionError({});
      }

      dispatch({ type: SubmitDone });
    } catch (error: any) {
      dispatch({ type: SubmitFailed, error });
    }
  };

  const mapSchemaToSteps = () => {
    return state.steps.map((step) => {
      const { properties = {}, $bitiforms = {} } = step;

      const fieldKeys = orderProperties(
        Object.keys(properties),
        $bitiforms.propertyOrder,
      );

      const fields = fieldKeys.reduce(
        (acc, field) => {
          acc[field as keyof SchemaValueType<T>] = {
            path: field,
            schema: properties[field],
            value: state.values[field],
            id: `form-${name}-${field}`,
            name: field,
            errors: state.errors[field],
            onChange: handleChange,
            disabled,
          };

          return acc;
        },
        {} as {
          [key in keyof SchemaValueType<T>]: FieldProps<Schema>;
        },
      );

      return {
        isValid: () => {
          return !Object.keys(fields).some((field) =>
            hasErrors(fields[field].errors),
          );
        },
        fields,
      };
    });
  };

  const clearSubmission = useCallback(() => {
    /* v8 ignore next 3 */
    if (!mounted.current) {
      return;
    }

    dispatch({ type: ClearSubmissionState });
  }, []);

  const steps = mapSchemaToSteps();

  const formProps: FormRendererProps<T> = {
    name,
    errors: state.errors,
    steps,
    values: state.values,
    onSubmit: handleSubmit,
    submissionState: state.submissionState,
    clearSubmission: clearSubmission,
    submissionErrors: state.submissionErrors,
    revealAllErrors,
    schema,
  } as unknown as FormRendererProps<T>;

  return [
    formProps,
    {
      revealAllErrors: state.revealAllErrors,
      values: formProps.values,
      updateValues,
    },
  ] as const;
}

interface FormProviderProps<T extends Schema> {
  revealAllErrors: boolean;
  values: SchemaValueType<T>;
  updateValues: ValueUpdater;
  children: ReactNode;
}

function FormProvider<T extends ObjectSchema>({
  revealAllErrors,
  values,
  updateValues,
  children,
}: FormProviderProps<T>) {
  return (
    <UpdateValuesContext.Provider value={updateValues}>
      <RevealErrorsContext.Provider value={revealAllErrors}>
        <FormValuesContext.Provider value={values}>
          {children}
        </FormValuesContext.Provider>
      </RevealErrorsContext.Provider>
    </UpdateValuesContext.Provider>
  );
}

export function Form<T extends ObjectSchema>({
  render,
  component,
  element,
  ...props
}: FormProps<T>) {
  const [formProps, context] = useForm<T>(props);

  if (typeof render === 'function' && component) {
    throw new Error(
      'one of render or component must be provided, but not both',
    );
  }

  if (typeof render === 'function') {
    return <FormProvider {...context}>{render(formProps)}</FormProvider>;
  }

  if (element) {
    return (
      <FormProvider {...context}>
        <FormRendererContext.Provider value={formProps}>
          {element}
        </FormRendererContext.Provider>
      </FormProvider>
    );
  }

  if (component) {
    const FormComponent = component;
    return (
      <FormProvider {...context}>
        <FormComponent {...formProps} />
      </FormProvider>
    );
  }

  throw new Error('one of render or component must be provided');
}

function useConfiguredValidator() {
  const { formats } = useFormConfig();
  const validatorRef = useRef<SchemaValidator>(null);

  function getValidator(): SchemaValidator {
    if (validatorRef.current == null) {
      validatorRef.current = createSchemaValidator({ formats });
    }
    return validatorRef.current;
  }

  return getValidator;
}
