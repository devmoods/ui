import classnames from 'classnames';
import * as React from 'react';

export const cx = classnames;

export function requiredProp(propName?: string): never {
  throw new Error(`The prop "${propName}" is required`);
}

type Value = number | string | null;

const toKebabCase = (value: string) => decamelize(value, '-');

type LeafValue = string | number | boolean;

export function flatten<T extends Record<string, any>>(
  obj: Record<string, T | LeafValue>,
  parentPath: string[] = [],
  result: Record<string, LeafValue> = {}
) {
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    const path = parentPath.concat([toKebabCase(key)]);
    if (typeof val === 'object' && val != null) {
      flatten(val, path, result);
    } else {
      // eslint-disable-next-line
      result[path.join('-')] = val;
    }
  }

  return result;
}

export type PropertyAccessorProxy<T, U = unknown> = {
  [P in keyof T]: T[P] extends Value ? U : PropertyAccessorProxy<T[P], U>;
};

function propertyAccessorProxy<T extends object, U = unknown>(
  object: T,
  fn: (path: string[], value: any) => U,
  path: string[] = []
): PropertyAccessorProxy<T, U> {
  return new Proxy(object, {
    get(target, property, receiver) {
      const newPath = path.concat(property.toString());
      const value = Reflect.get(target, property, receiver);
      return value && typeof value === 'object' && !Array.isArray(value)
        ? propertyAccessorProxy(value, fn, newPath)
        : fn(newPath, value);
    }
  }) as PropertyAccessorProxy<T, U>;
}

export type CSSPropertyAccessorProxy<T extends object> = PropertyAccessorProxy<
  T,
  CssCustomProperty<string>
>;

export function cssProxy<T extends object>(
  object: T
): CSSPropertyAccessorProxy<T> {
  return propertyAccessorProxy(
    object,
    (path, value) => new CssCustomProperty(path, value)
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

export type As<BaseProps = any> = React.ElementType<BaseProps>;

export type PropsWithAs<
  ComponentType extends As,
  ComponentProps
> = ComponentProps &
  Omit<
    React.ComponentPropsWithRef<ComponentType>,
    'as' | keyof ComponentProps
  > & {
    as?: ComponentType;
  };

export type PropsFromAs<
  ComponentType extends As,
  ComponentProps
> = (PropsWithAs<ComponentType, ComponentProps> & { as: ComponentType }) &
  PropsWithAs<ComponentType, ComponentProps>;

export type ComponentWithForwardedRef<
  ElementType extends React.ElementType,
  ComponentProps
> = React.ForwardRefExoticComponent<
  ComponentProps &
    React.HTMLProps<React.ElementType<ElementType>> &
    React.ComponentPropsWithRef<ElementType>
>;

export interface ComponentWithAs<ComponentType extends As, ComponentProps> {
  <TT extends As>(
    props: PropsWithAs<TT, ComponentProps>
  ): React.ReactElement | null;
  (
    props: PropsWithAs<ComponentType, ComponentProps>
  ): React.ReactElement | null;

  displayName?: string;
  defaultProps?: Partial<PropsWithAs<ComponentType, ComponentProps>>;
}

export function forwardRefWithAs<Props, ComponentType extends As = 'div'>(
  comp: (
    props: PropsFromAs<ComponentType, Props>,
    ref: React.RefObject<any>
  ) => React.ReactElement | null
) {
  return React.forwardRef(comp as any) as unknown as ComponentWithAs<
    ComponentType,
    Props
  >;
}

export type AssignableRef<ValueType> =
  | {
      bivarianceHack(instance: ValueType | null): void;
    }['bivarianceHack']
  | React.MutableRefObject<ValueType | null>;

export function assignRef<RefValueType = any>(
  ref: AssignableRef<RefValueType> | null | undefined,
  value: any
) {
  if (ref == null) return;
  if (typeof ref === 'function') {
    ref(value);
  } else {
    try {
      // eslint-disable-next-line no-param-reassign
      ref.current = value;
    } catch (error) {
      throw new Error(`Cannot assign value "${value}" to ref "${ref}"`);
    }
  }
}

export function useForkedRef<RefValueType = any>(
  ...refs: (AssignableRef<RefValueType> | null | undefined)[]
) {
  return React.useMemo(() => {
    if (refs.every(ref => ref == null)) {
      return null;
    }
    return (node: any) => {
      refs.forEach(ref => {
        assignRef(ref, node);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...refs]);
}

export function createNamedContext<ContextValueType>(
  name: string,
  defaultValue: ContextValueType
): React.Context<ContextValueType> {
  const Ctx = React.createContext<ContextValueType>(defaultValue);
  Ctx.displayName = name;
  return Ctx;
}

function decamelize(str: string, separator: string) {
  return str
    .replace(/([a-z\d])([A-Z])/g, '$1' + separator + '$2')
    .replace(/([A-Z]+)([A-Z][a-z\d]+)/g, '$1' + separator + '$2')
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
  groupKey: (item: T) => K
): Record<K, T[]> {
  const result = {} as Record<K, T[]>;
  for (const item of collection) {
    const key = groupKey(item);
    if (!Object.prototype.hasOwnProperty.call(result, key)) {
      result[key] = [];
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
export function toArray<T>(value: T | T[] | null): T[] {
  if (value == null) {
    return [];
  }
  if (Array.isArray(value)) {
    return value;
  }
  return [value];
}

export function indexByKey<T extends Record<string, any>>(
  collection: Iterable<T>,
  key: keyof T
): Record<T[keyof T], T> {
  const entries = Array.from(collection, x => [x[key], x] as const);
  return Object.fromEntries(entries);
}
