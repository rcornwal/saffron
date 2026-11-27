# Saffron — Personal Finance

A TypeScript monorepo for a mobile-first web experience, with Expo for future iOS and Android apps and a NestJS modular monolith API.

## Get started

Use Node 24.3+ (24.x) and npm. With nvm:

```sh
nvm install
nvm use
npm install
cp env.example env.local
./start-dev.sh
```

Expo web opens at http://localhost:8081. The API health endpoint is http://localhost:3000/api/health. No MongoDB instance is required until you set `MONGODB_URI`.

```sh
./start-dev-server.sh  # API only, with file watching
npm run dev:mobile    # Expo web only
```

Run scripts from any directory using their absolute paths. The combined helper stops both services when either exits. Stop development with Ctrl+C. If ports are occupied, free them before starting; Expo choosing a different port also requires updating the API's CORS origins.

## Repository

```text
apps/mobile/       Expo Router, React Native, NativeWind, Reusables components
apps/server/       NestJS API and optional Mongoose connection
packages/contracts/ Shared client/server TypeScript response contracts
```

The backend is one application. Add domain modules within `apps/server/src` as finance features grow. The app includes Google/Apple login, protected pages, sign-out, and a server session guard. Account aggregation, transactions, and finance persistence models are not implemented yet. See [authentication setup](docs/authentication.md) to register providers and enable sign-in.

## Mock finance walkthrough

After signing in, Saffron opens **Budget**. The bottom tabs are **Debt**, **Spending**, **Budget**, and **Savings**. The top-bar menu opens Transactions, Income, Spending Categories, Settings, and Profile. Existing `/home` links redirect to Budget.

All financial figures come from `apps/mobile/features/finance/data/demo.json`, using a fixed sample date of November 16, 2026. Authentication remains real. No bank accounts, Plaid calls, or finance API endpoints are used. Transaction recategorization updates related views in memory; reloading or selecting **Reset demo data** in Settings restores the fixture. Appearance supports System, Light, and Dark for the current session.

The walkthrough includes a safe-to-spend explanation, calendar/day/month spending views, transaction search and filters, category creation/editing/deletion, one level of subcategories, category reassignment, and debt/fund details. Parent views roll up direct and child activity and budgets once. Subcategories inherit their parent’s color while retaining their own icon. Deletion requires reassignment when activity, budget, or children would otherwise be orphaned; Uncategorized is a protected fallback destination. Plan editing, bank setup, and full forecast/reconciliation logic are intentionally outside this pass. Static web hosting must support Expo's exported nested routes, including dynamic-route fallback handling.

The mobile code is organized around these boundaries:

| Location                    | Responsibility                                           |
| --------------------------- | -------------------------------------------------------- |
| `app/(app)/`                | Thin Expo Router entry points                            |
| `components/layout/`        | Shared top bar, menu, tabs, screen spacing               |
| `components/ui/`            | Reusable visual primitives and motion                    |
| `components/theme/`         | Semantic light/dark tokens and reduced-motion preference |
| `features/finance/domain/`  | Types, pure selectors, and local update rules            |
| `features/finance/data/`    | JSON fixture and replaceable repository implementation   |
| `features/finance/screens/` | Screen composition and interaction state                 |

`FinanceProvider` accepts a repository interface, so a future API source can replace local storage without moving data-fetching concerns into screen components. All amounts are stored as integer cents. Shared selectors calculate the displayed totals; the illustrative cash forecast is not a production financial engine.

Run mobile model checks with `npm run test -w @saffron/mobile`; `npm test` runs both mobile and server suites.

## Environment files

The server loads **repository-root** `env.local` in development and `env.production` when `NODE_ENV=production`. Dotted `.env.local` and `.env.production` are supported as lower-priority alternatives. Existing process variables take precedence. Files containing secrets are ignored by Git.

| Variable       | Purpose                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------- |
| `MONGODB_URI`  | MongoDB or Atlas URI; empty disables the database in development                             |
| `PORT`         | API port, default `3000`                                                                     |
| `CORS_ORIGINS` | Comma-separated web origins, defaults to localhost and 127.0.0.1 on port 8081 in development |
| `NODE_ENV`     | `development`, `test`, or `production`                                                       |

Production requires a MongoDB URI, explicit CORS origins, HTTPS auth/frontend origins, a session secret, and at least one configured sign-in provider. Mongoose disables automatic index creation in production; manage indexes deliberately when adding schemas. A configured but unreachable database prevents API startup. `/api/health` reports database connection state; it is a liveness endpoint, not a database readiness guarantee.

For the client, copy `apps/mobile/.env.example` to `apps/mobile/.env.local` when an explicit API URL is needed:

```dotenv
EXPO_PUBLIC_API_URL=http://localhost:3000/api
```

All `EXPO_PUBLIC_*` values are public and bundled into the app. Keep the MongoDB URI exclusively in the server's root environment file. Restart Expo after editing client environment settings.

For physical phones, use your computer's LAN IP in `EXPO_PUBLIC_API_URL`. For web opened through that IP, add its exact origin (for example `http://192.168.1.10:8081`) to root `CORS_ORIGINS`. Android emulators commonly use `http://10.0.2.2:3000/api`; iOS simulators can use localhost. The web default infers the browser hostname and uses port 3000; deployed web builds must set an explicit HTTPS API URL before building.

## Native development

```sh
npm run ios -w @saffron/mobile
npm run android -w @saffron/mobile
```

These launch Expo for a simulator, emulator, or compatible development client. A matching Expo Go version or native development build is required; native device behavior has not been validated in this scaffold. Configure unique app identifiers and signing before store builds.

## Validation and builds

```sh
npm run typecheck
npm test
npm run build
npm run format:check
```

Builds compile shared contracts and the API, then export static web files into `apps/mobile/dist`. API output is `apps/server/dist`.

After building, run the API in production using `NODE_ENV=production npm run start -w @saffron/server`. Set `EXPO_PUBLIC_API_URL` for the intended deployment when building the frontend. Serve the web export with a static host and the API with a Node process manager. No hosting or deployment is configured.

Shared contracts contain types only. Rebuild them after changes with `npm run build -w @saffron/contracts`.

## UI foundation

Expo SDK 57 is paired with stable NativeWind 4.2.7 and Tailwind 3.4, following NativeWind's documented compatibility. The locally owned Button and Text sources come from [React Native Reusables](https://github.com/founded-labs/react-native-reusables/tree/main/packages/registry/src/nativewind/components/ui); their MIT license is retained alongside the components. This follows Reusables' copy-and-own model rather than installing an all-in-one UI package.

See [the style guide](docs/style.md) for visual and interaction principles, and [the design foundation](docs/design.md) for theme and component implementation notes.

## Dependency audit

The initial `npm audit` reports six findings (three moderate, three high) in Expo SDK 57's transitive dependencies: `minimatch` via fingerprinting and `decode-uri-component` via Expo Router's `query-string`. npm's proposed direct-package fixes change Expo major versions. They have not been forced or overridden because their module formats and APIs require compatibility work. Revisit the Expo/NativeWind pairing before production deployment; the scaffold is a development foundation.
