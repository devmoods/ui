import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';

import {
  FORMAT_VALIDATORS,
  type FormatValidator,
  type JsonPointerOrString,
} from './jsonschema';
import { resolveWidget as defaultResolveWidget } from './resolveWidget';
import {
  type FormBaseSchema,
  type FormRendererProps,
  type Schema,
  type SchemaValueType,
} from './types';

export interface FormConfig {
  /**
   * Key-value pairs mapping a text keys to human readable
   * localized strings.
   */
  texts: Texts;

  /**
   * Map of available field widgets.
   */
  widgets: Record<string, ComponentType<any>>;

  /**
   * JSON Schema format validators.
   */
  formats: Record<string, FormatValidator>;

  /**
   * Resolver function used to decide which widget to render
   * based on the given schema.
   *
   * Note: The function *must* be ref-stable to avoid severe performance
   * regressions.
   */
  resolveWidget: (
    schema: Schema,
    widgets: Record<string, ComponentType<any>>,
  ) => ComponentType<any>;
}

const defaultTexts = {
  'wizard.next': 'Continue',
  'wizard.prev': 'Go back',
  'wizard.fixErrorsBeforeContinue': 'Fix the errors above before continuing',
  'errors.required': 'Must be filled in',
  'errors.radiogroup.required': 'Select an element',
  'errors.checkbox.required': 'Must be checked',
  'errors.minItems': 'You must select at least {count}',
  'errors.maxLength': 'The maximum length is {maxLength}',
  'errors.minLength': 'The minimum length is {minLength}',
  'errors.minimum': 'Minimum value is {minimum}',
  'errors.invalidFormat.email': 'Not a valid email address',
  'arrayfield.remove': 'Remove item',
  'arrayfield.add': 'Add item',
  'boolean.yes': 'Yes',
  'boolean.no': 'No',
  'password.show': 'Show password',
  'submissionErrors.title': 'Failed to submit',
};

type DefaultTexts = typeof defaultTexts;

export interface Texts extends Partial<DefaultTexts> {}

const defaultFormats = FORMAT_VALIDATORS;

const defaults: FormConfig = {
  widgets: {},
  formats: defaultFormats,
  texts: defaultTexts,
  resolveWidget: defaultResolveWidget,
};

const FormConfigContext = createContext<FormConfig>(defaults);
FormConfigContext.displayName = 'FormConfigContext';

export function useFormConfig() {
  return useContext(FormConfigContext);
}

export interface FormConfigProviderProps extends Partial<FormConfig> {
  children: ReactNode;
}

/**
 * `FormConfigProvider` sets up configuration for
 * its child `Form`s.
 *
 * They can be nested, such that an inner form has different
 * config from a Form higher up in the tree. But in most use
 * cases you should stick to one high up in your component tree.
 */
export function FormConfigProvider({
  widgets = defaults.widgets,
  texts = defaults.texts,
  formats = defaults.formats,
  resolveWidget = defaults.resolveWidget,
  children,
}: FormConfigProviderProps) {
  const value = useMemo(
    () => ({
      widgets: {
        ...defaults.widgets,
        ...widgets,
      },
      texts: {
        ...defaults.texts,
        // A text that is undefined keeps its default.
        ...Object.fromEntries(
          Object.entries(texts).filter(([, text]) => text !== undefined),
        ),
      },
      formats: {
        ...defaults.formats,
        ...formats,
      },
      resolveWidget,
    }),
    [widgets, texts, formats, resolveWidget],
  );

  return (
    <FormConfigContext.Provider value={value}>
      {children}
    </FormConfigContext.Provider>
  );
}

export const FormValuesContext = createContext<{ [key: string]: any }>({});
FormValuesContext.displayName = 'FormValuesContext';

/**
 * This is rather expensive. Make sure you really need it before using it.
 *
 * It should mostly be used in custom widgets when you need to compute
 * some value based on other values in the form. See the example folders
 * for how this could be used to your advantage.
 */
export function useFormValues<T extends FormBaseSchema = FormBaseSchema>() {
  return useContext(FormValuesContext) as SchemaValueType<T>;
}

/**
 * Used to communicate to all widgets that they should reveal their
 * errors.
 *
 * Widgets should use `useRevealErrors` to manage error reveal state
 * locally, but synchronize with the global state when it is changed
 * to `true´.
 *
 * Triggered on submit and when going to the next step in a wizard.
 */
export const RevealErrorsContext = createContext<boolean>(false);
RevealErrorsContext.displayName = 'RevealErrorsContext';

/**
 * Hook for use in Widget components
 *
 * By default error messages should no be shown until a field
 * has been touched. In the `onBlur` handler of the input components,
 * widget implementations should call `revealErrors.enable()` returned
 * from this hook.
 *
 * Widgets using this hook will automatically make sure that the value
 * is in sync with the global one.
 */
export function useRevealErrors() {
  const revealErrors = useContext(RevealErrorsContext);
  const [value, setValue] = useState<boolean>(false);
  const enable = useCallback(() => setValue(true), []);

  useEffect(() => {
    setValue(revealErrors);
  }, [revealErrors]);

  return {
    value,
    enable,
  };
}

export type UpdateFn<T = any> = (previousValues: T) => T;
export type ValueUpdater<T = any> = (
  jsonPointer: JsonPointerOrString,
  updater: UpdateFn<T>,
) => void;

export const UpdateValuesContext = createContext<ValueUpdater | null>(null);

UpdateValuesContext.displayName = 'UpdateValuesContext';

export function useUpdateValues<TValueAtPath = any>(
  jsonPointer: JsonPointerOrString,
) {
  const context = useContext(UpdateValuesContext);
  if (context == null) {
    throw new Error('Not wrapped in UpdateValuesContext.Provider');
  }

  return useCallback(
    (updater: UpdateFn<TValueAtPath>) => context(jsonPointer, updater),
    [jsonPointer, context],
  );
}

export const FormRendererContext = createContext<FormRendererProps<any> | null>(
  null,
);
FormRendererContext.displayName = 'FormRendererContext';

export function useFormRenderer<T extends Record<string, any>>() {
  const context = useContext(FormRendererContext);
  /* v8 ignore next 3 */
  if (context == null) {
    throw new Error();
  }
  return context as FormRendererProps<T>;
}
