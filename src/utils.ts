import {
  createContext,
  type Context,
  useMemo,
  type RefObject,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactNode,
  type ReactElement,
} from 'react';
import reactFastCompare from 'react-fast-compare';

// An own value, not a re-export. The build would move a re-export of
// another package into the index.js barrel, which is not 'use client'.
export const isDeepEqual: typeof reactFastCompare = reactFastCompare;

export { cx } from './cx';

export function requiredProp(propName?: string): never {
  throw new Error(`The prop "${propName}" is required`);
}

type Value = number | string | null;

const toKebabCase = (value: string) => decamelize(value, '-');

type LeafValue = string | number | boolean;

// oxlint-disable-next-line typescript/no-explicit-any -- `unknown` does not take an interface
export function flatten<T extends Record<string, any>>(
  obj: Record<string, T | LeafValue>,
  parentPath: string[] = [],
  result: Record<string, LeafValue> = {},
) {
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    const path = parentPath.concat([toKebabCase(key)]);
    if (typeof val === 'object' && val != null) {
      flatten(val, path, result);
    } else {
      Object.defineProperty(result, path.join('-'), {
        value: val,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
  }

  return result;
}

export type PropertyAccessorProxy<T, U = unknown> = {
  [P in keyof T]: T[P] extends Value ? U : PropertyAccessorProxy<T[P], U>;
};

function propertyAccessorProxy<T extends object, U = unknown>(
  object: T,
  fn: (path: string[], value: unknown) => U,
  path: string[] = [],
): PropertyAccessorProxy<T, U> {
  return new Proxy(object, {
    get(target, property, receiver) {
      const newPath = path.concat(property.toString());
      const value = Reflect.get(target, property, receiver);
      return value && typeof value === 'object'
        ? propertyAccessorProxy(value, fn, newPath)
        : fn(newPath, value);
    },
  }) as PropertyAccessorProxy<T, U>;
}

export type CSSPropertyAccessorProxy<T extends object> = PropertyAccessorProxy<
  T,
  string
>;

export function cssProxy<T extends object>(
  object: T,
): CSSPropertyAccessorProxy<T> {
  return propertyAccessorProxy(
    object,
    (path) => `var(--${path.map(toKebabCase).join('-')})`,
  );
}

export class CssCustomProperty<T = string> {
  value: T;
  path: string[];
  constructor(path: string[], value: T) {
    this.path = path;
    this.value = value;
  }

  raw() {
    return this.value;
  }

  valueOf() {
    return `var(--${this.path.map(toKebabCase).join('-')})`;
  }
}

// oxlint-disable-next-line typescript/no-explicit-any -- a component with any props
export type As<Props = any> = ElementType<Props>;

export type PropsWithAs<Props, Type extends As> = Props &
  Omit<ComponentPropsWithRef<Type>, 'as' | keyof Props> & {
    as?: Type;
  };

export interface ComponentWithAs<Props, DefaultType extends As> {
  <Type extends As>(
    props: PropsWithAs<Props, Type> & { as: Type },
  ): ReactElement;

  (props: PropsWithAs<Props, DefaultType>): ReactElement;

  displayName?: string;
}

export function withAs<Props, ComponentType extends As>(
  component: (props: PropsWithAs<Props, ComponentType>) => ReactNode,
) {
  return component as unknown as ComponentWithAs<Props, ComponentType>;
}

export type AssignableRef<ValueType> =
  | {
      // `void` lets a callback return anything, like `(node) => (x = node)`.
      // A returned function is used as the cleanup, as in React 19.
      bivarianceHack(instance: ValueType | null): void;
    }['bivarianceHack']
  | RefObject<ValueType | null>;

// oxlint-disable-next-line typescript/no-explicit-any -- public default, a ref to anything
export function assignRef<RefValueType = any>(
  ref: AssignableRef<RefValueType> | null | undefined,
  value: unknown,
) {
  if (ref == null) {
    return;
  }
  if (typeof ref === 'function') {
    ref(value as RefValueType);
  } else {
    try {
      ref.current = value as RefValueType;
    } catch {
      throw new Error(`Cannot assign value "${value}" to ref "${ref}"`);
    }
  }
}

// Runs every cleanup, also when one throws, and then throws the first error.
function runAll(cleanups: (() => void)[]) {
  const errors: unknown[] = [];

  for (const cleanup of cleanups) {
    try {
      cleanup();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 0) {
    throw errors[0];
  }
}

// oxlint-disable-next-line typescript/no-explicit-any -- public default, a ref to anything
export function useForkedRef<RefValueType = any>(
  ...refs: (AssignableRef<RefValueType> | null | undefined)[]
) {
  return useMemo(() => {
    if (refs.every((ref) => ref == null)) {
      return null;
    }
    // The cleanup of the last attach, for a call with null.
    let latest: (() => void) | null = null;

    // React 19 does not call a ref with null when it returned a cleanup, so
    // return one. Each callback ref is cleaned up like React would: with its
    // own cleanup if it returned one, or else by calling it with null.
    // Each attach gets its own cleanup, so the ref can be on several
    // elements at once. A call with null detaches the last attach, for code
    // that calls refs the old way. After a ref threw, React calls with null,
    // but nothing is set any more.
    // oxlint-disable-next-line typescript/no-explicit-any -- the result fits the `ref` of any element
    return (node: any) => {
      if (node == null) {
        const run = latest;
        latest = null;
        run?.();
        return;
      }
      const cleanups: (() => void)[] = [];
      try {
        for (const ref of refs) {
          if (typeof ref === 'function') {
            // Add the null call first, so a ref that throws also gets it, as
            // React does. It may have saved the node before it threw.
            const index = cleanups.push(() => ref(null)) - 1;
            const cleanup: unknown = ref(node);
            if (typeof cleanup === 'function') {
              cleanups[index] = cleanup as () => void;
            }
          } else if (ref != null) {
            assignRef(ref, node);
            cleanups.push(() => assignRef(ref, null));
          }
        }
      } catch (error) {
        // React gets no cleanup when a ref throws, so undo the refs already
        // set. The error from the ref is the one that matters.
        try {
          runAll(cleanups);
        } catch {
          // Ignore it.
        }
        throw error;
      }
      let done = false;
      const detach = () => {
        if (done) {
          return;
        }
        done = true;
        if (latest === detach) {
          latest = null;
        }
        runAll(cleanups);
      };
      latest = detach;
      return detach;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...refs]);
}

export function createNamedContext<ContextValueType>(
  name: string,
  defaultValue: ContextValueType,
): Context<ContextValueType> {
  const Ctx = createContext<ContextValueType>(defaultValue);
  Ctx.displayName = name;
  return Ctx;
}

function decamelize(str: string, separator: string) {
  return str
    .replace(/([a-z\d])([A-Z])/g, `$1${separator}$2`)
    .replace(/([A-Z]+)([A-Z][a-z\d]+)/g, `$1${separator}$2`)
    .toLowerCase();
}

/**
 * Group a collection by a given key.
 *
 * Returns a new object with the keys being the set
 * of distinct results from the `groupKey` function.
 */
export function groupBy<T, K extends string | number | symbol>(
  collection: Iterable<T>,
  groupKey: (item: T) => K,
): Record<K, T[]> {
  const result = {} as Record<K, T[]>;

  for (const item of collection) {
    const key = groupKey(item);
    if (!Object.prototype.hasOwnProperty.call(result, key)) {
      Object.defineProperty(result, key, {
        value: [],
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
    result[key].push(item);
  }
  return result;
}

/**
 * Make sure the value is enclosed in an array.
 *
 * If the value already is an array, it will do nothing.
 */
// Numbers in CSS custom properties get no unit, so add one.
export function toCssLength<T>(value: T): T | string {
  return typeof value === 'number' ? `${value}px` : value;
}

export function toArray<T>(value: T | T[] | null): T[] {
  if (value == null) {
    return [];
  }
  if (Array.isArray(value)) {
    return value;
  }
  return [value];
}

// oxlint-disable-next-line typescript/no-explicit-any -- `unknown` does not take an interface
export function indexByKey<T extends Record<string, any>>(
  collection: Iterable<T>,
  key: keyof T,
): Record<T[keyof T], T> {
  const entries = Array.from(collection, (x) => [x[key], x] as const);
  return Object.fromEntries(entries);
}
