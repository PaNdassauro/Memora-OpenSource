# Contributing to Memora

Thanks for taking the time to contribute. This project is a self-hosted
photo library — keep contributions focused on features that make sense for
people running their own instance.

## Development setup

See the **Quick start** section in the [README](README.md). You'll need:

- Node 20+
- A Supabase project (free tier is fine)
- An S3-compatible bucket pair
- Optionally Docker if you want to work on `ml-service`

## Coding conventions

- TypeScript everywhere on the frontend; no `any`.
- Validate any external input with [Zod](https://zod.dev/) before using it.
- Keep files under ~200 lines where possible — extract utilities.
- Tailwind + shadcn for styling. Don't pull in another UI kit.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org/)
  loosely — `feat:`, `fix:`, `chore:`, etc.

## Pull requests

1. Fork and create a feature branch off `main`.
2. Run `npm run lint` and `npm run build` locally — both must pass.
3. Open a PR with a short description of *why*, not just *what*.
4. If you touched the database schema, add a new migration in
   `supabase/migrations/` rather than editing existing ones.

## Reporting bugs

Open an issue with:

- What you expected vs. what happened
- Browser / OS / Supabase region if relevant
- Repro steps (a small ZIP of test photos helps if it's an import bug)

## License

By contributing, you agree that your contributions will be licensed under
the MIT license that ships with this repository.
