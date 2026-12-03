# Architecture

Use pnpm from the workspace root. The [root scripts](../package.json) run builds, type checks, lint and Jest through Turborepo. Each app's package manifest lists its dependencies. Keep secrets in per-app, uncommitted environment files.

## Mobile

The Expo app uses file-based routing, React Native StyleSheet and shared themed components. Client records live on-device in SQLCipher through Drizzle's op-sqlite adapter. [Database schema and migrations](SCHEMA.md) · [Key storage](MOBILE/LOCKING.md)

Use EAS Build and Submit for native releases. The intended release strategy uses EAS Update for compatible JS and asset changes. Run mobile tests with `pnpm test:mobile` (Jest with the Expo preset). Use integration tests where unit coverage misses behavior across layers.

## Server and web

Fastify exposes tRPC procedures under [server routers](../apps/server/routers/). Use tRPC for client APIs except where a third-party integration requires REST. The public Astro site makes dynamic calls in server-side page frontmatter through the [shared web client](../apps/web/src/lib/trpc.ts), which imports the server's `AppRouter` type. See the [web README](../apps/web/README.md) for local commands.

Use Lucide icons through `astro-icon`. Import project SVG assets from `apps/web/src/assets/` as Astro components. Avoid hand-written inline SVG.

## Shared release assets

The Expo config sets the installed name and the `midwifesnotebook://` scheme. The shared icon and splash images use the
[website mark](../apps/web/public/logo.svg). See [store listing copy and screenshot content](MOBILE/STORE_LISTING.md).
The release app is linked to [@davidasix/midwifes-notebook](https://expo.dev/accounts/davidasix/projects/midwifes-notebook).
Its Android application ID is `com.midwifesnotebook`. Android installs it separately from `com.davidasix.midwifesnotebook`. Each installation has its own local notebook.
