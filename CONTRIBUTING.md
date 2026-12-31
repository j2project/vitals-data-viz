# Contributing

## Set up

You need Node 22 or newer. `.nvmrc` names the version the checks use.

```console
npm install
npm run dev
npm run check
```

`npm run check` runs what GitHub runs: formatting, types, lint, unit tests with coverage, the build and the browser tests. The browser tests use the Chrome on your computer. The build stops when the chart alone gets larger than 15 kB compressed.

## Where things go

- **The rules live in `src/domain.ts` and `src/reading.ts`**, with nothing from React in them. If a rule changes, change it there and in the [technical specification](docs/technical-specification.md).
- **Every sentence about the readings and every word beside a mark comes from `src/words`.** Chart, table, slider and text use the same ones. The names of buttons and tabs, and the texts of the page around the charts, are in `src/App.tsx`. They never say why something happened or what to do.
- **`src/chart/layout.ts` decides where things go**, as a plain function that can be tested without a screen.
- **`src/system` is a copy.** It comes from [Healthcare AI Components](https://github.com/j2project/healthcare-ai-components). Change the part there, release it, and copy it here with that repo’s `scripts/sync-system.mjs`. The same goes for the files listed in `src/system/SYSTEM.json`.
- `index.html` and the files in `public` are made by a script in the same repo.
- [Design decisions](docs/design-decisions.md) says why things are the way they are. Read it before you change how something behaves.

## Pull requests

- One purpose for each. Formatting never travels with a change in behavior.
- A fault that is fixed has a test that fails without the fix.
- An exception to a lint rule names one rule, sits on one line and says why.
- Use made-up people and records only.
