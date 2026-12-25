# Third-party software

This repository contains no code, fonts or images of others. The avatars and icons under `icons/` were made for this project.

`npm ci` downloads the packages below into `node_modules`; they are not part of this repository and come with their own licence texts.

| Package | Used for | Licence |
| --- | --- | --- |
| `@opencode/plugin` | interface to OpenCode, needed to run | MIT |
| `typescript` | type check, development only | Apache-2.0 |
| `vitest` | tests, development only | MIT |
| `oxlint` | lint, development only | MIT |

`@opencode/plugin` brings further packages with it. All packages in `package-lock.json` name one of these licences: MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0, CC0-1.0, CC-BY-3.0, or the choice of AFL-2.1 or BSD-3-Clause. None of them requires publishing your own code. `tests/licenses.test.ts` fails when a package with another licence is added.

What the packages declare was checked, not every licence text; this is not legal advice. Whoever ships the plugin together with `node_modules`, for example in an installer, has to include the licence texts and notices of the packages.
