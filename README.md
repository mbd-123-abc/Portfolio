This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Daily Grind pipeline

The `/dailygrind` page is filled by a daily job that reads GitHub, Vercel and Google Drive and stores the result in KV. The cron runs at 08:00 UTC (12 AM PST, 1 AM PDT). All variables are server-side; see `.env.example` for the full list.

### One-time setup

1. Copy `.env.example` to `.env.local` for local use.
2. Create the tokens:
   - `CRON_SECRET`: random string, 16+ characters, letters and digits only.
   - `GITHUB_TOKEN`: fine-grained, read-only, with Metadata + Contents read, and access to every repo you want shown.
   - `VERCEL_TOKEN`, plus `VERCEL_TEAM_ID` if the project is under a team.
3. Create a Google service account and enable the Drive API for its project. Put its email in `GOOGLE_CLIENT_EMAIL` and its private key in `GOOGLE_PRIVATE_KEY` (keep the `\n` escapes). Share both Drive folders with that email as Viewer, and set `GOOGLE_DRIVE_WIP_FOLDER_ID` and `GOOGLE_DRIVE_PORTFOLIO_FOLDER_ID`.
4. To hide a repo, add the `hide` topic to it on GitHub.
5. Set all variables in the Vercel project settings for Production.
6. After the first deploy, populate the data once:

   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" "https://<your-domain>/api/refresh"
   ```

### Local checks

- Preview the page with sample data under `next dev`: `/dailygrind?sample=full`, `/dailygrind?sample=partial`, or `/dailygrind?sample=empty`.
- Run the refresh without writing anything:

  ```bash
  curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/refresh?dryRun=1"
  ```
