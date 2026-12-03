# Contributing to Gebere360

Start with the [local setup](README.md#run-locally). Run npm commands from the repository root. Create a branch from the latest main for each change and open a pull request describing the behavior, the affected workspace, and the checks you ran.

## Trace a feature

For example, the land calculator page calls methods in the web API client. The client sends requests to `/api/v1`; the Next.js rewrite forwards them to Express. The land router handles plot records, while shared utilities calculate area. Follow the same path when changing an existing feature.

- [Land calculator page](apps/web/src/app/land-calculator/page.tsx)
- [Web API client](apps/web/src/lib/api-client.ts)
- [Land router](apps/api/src/modules/land/land.router.ts)
- [Land calculations](packages/shared/src/utils/land.ts)

## Verify a change

| Command | What it checks |
| --- | --- |
| `npm run build:shared` | Rebuild shared types and utilities after editing them. |
| `npm test` | Run shared, API and web tests. API tests use an in-memory store. |
| `npm run build` | Generate the Prisma client, compile the API and build web production pages. |
| `npm run typecheck` | Check workspace TypeScript types. Build shared and generate Prisma first. |
| `npm run lint` | Run the configured web ESLint checks. |

The API dev script compiles once at startup. Restart it after API changes. Next.js reloads web edits automatically. For a UI change, include the route and how you exercised it. For a database change, include the Prisma migration and report which disposable PostgreSQL database or local instance you tested it against. Keep credentials in ignored environment files.
