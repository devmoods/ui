export class JsonPointer {
  public static from(value: string): JsonPointer {
    if (value === '') {
      return new JsonPointer([]);
    }

    if (!value.startsWith('/')) {
      value = `/${value}`;
    }

    const [, ...tokens] = value.split('/');
    return new JsonPointer(
      tokens.map((token) => {
        return token.replace(/~1/g, '/').replace(/~0/g, '~');
      }),
    );
  }

  private tokens: string[];

  constructor(tokens: string[]) {
    this.tokens = tokens;
  }

  public toString(): string {
    if (this.tokens.length === 0) {
      return '';
    }

    const tokens = this.tokens.map((token) => {
      return token.replace(/~/g, '~0').replace(/\//g, '~1');
    });

    return `/${tokens.join('/')}`;
  }

  public toPath() {
    return this.tokens;
  }
}

export type JsonPointerOrString = JsonPointer | string;

// Heavily inspired by https://github.com/debitoor/dot-prop-immutable
export function updateObjectValueAtPath<
  TUpdatedValue,
  TObject extends { [key: string]: any } = { [key: string]: any },
>(
  object: TObject,
  jsonPointer: JsonPointerOrString,
  value: ((value: TUpdatedValue) => TUpdatedValue) | TUpdatedValue,
): TObject {
  const path = (
    typeof jsonPointer === 'string'
      ? JsonPointer.from(jsonPointer)
      : jsonPointer
  ).toPath();

  const update = (
    object: TObject, // eslint-disable-line @typescript-eslint/no-shadow
    path: string[], // eslint-disable-line @typescript-eslint/no-shadow
    value: TUpdatedValue | ((value: TUpdatedValue) => TUpdatedValue), // eslint-disable-line @typescript-eslint/no-shadow
    index: number,
  ) => {
    let clone: any = undefined;
    let head: number | string = path[index];

    if (path.length > index) {
      if (Array.isArray(object)) {
        head = parseInt(head, 10);
        clone = object.slice();
      } else {
        clone = { ...object };
      }

      clone[head] = update(
        object[head] !== undefined ? object[head] : {},
        path,
        value,
        index + 1,
      );

      return clone;
    }

    return typeof value === 'function' ? (value as any)(object) : value;
  };

  return update(object, path, value, 0);
}

export function getObjectValueAtPath<T extends { [key: string]: any }>(
  object: T,
  path: JsonPointerOrString,
): T | undefined {
  if (typeof path === 'string') {
    path = JsonPointer.from(path);
  }

  for (const token of path.toPath()) {
    if (Object.prototype.hasOwnProperty.call(object, token)) {
      object = object[token];
    } else {
      return undefined;
    }
  }

  return object;
}
