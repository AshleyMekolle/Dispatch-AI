# Dispatch frontend

Next.js 15 (App Router), React 19, TypeScript and Tailwind CSS v4.

```bash
npm install
echo "BACKEND_URL=http://127.0.0.1:8000" > .env.local   # where the FastAPI backend runs
npm run dev                                            # http://localhost:3000
```

Useful pages:

- `/` the home page, `/case-study`, `/privacy`, `/terms`
- `/demo` a walkthrough with sample data. It needs no backend and sends nothing.
- `/login`, `/signup` and the signed-in app (`/dashboard`, `/automations`, `/history` and more).
  These need the backend running.

Design: colors, type sizes and the 6px corner are defined once in
`src/app/globals.css`, and Tailwind's own palette is switched off, so use names
like `bg-surface` and `text-muted`. Every plan is shown with the shared `Docket`
in `src/components/ui`. Use one `primary` button per screen.

Browser requests go to `/api/backend/*`, a route handler that adds the session
token from an httpOnly cookie and forwards to the API, so tokens never reach
browser JavaScript. `src/middleware.ts` refreshes the session when it expires.

Set `SITE_URL` in production so the social preview image uses the right address
(on Vercel it is picked up automatically).

Checks: `npm run lint` and `npm run build` (the build type-checks).
