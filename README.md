# @devmoods/ui

> All of the lights.

```
npm install @devmoods/ui --registry=https://npm.pkg.github.com/
```

## Publishing

This library is published to the [GitHub Package Registry]().

```json
{
  "publishConfig": {
    "registry": "https://npm.pkg.github.com/"
  }
}
```

Make sure `~/.npmrc` contains the line

```
//npm.pkg.github.com/:_authToken=PERSONAL_ACCESS_TOKEN
```

to be able to authenticate.

To publish a new version, run `npm publish --tag=experimental`
