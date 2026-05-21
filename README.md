# InterviewIQ

An AI-powered tool for The Sleep Company to generate tailored, bias-free interview question papers based on candidate CVs and Job Descriptions.

## Tech Stack
- Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui
- Prisma (PostgreSQL)
- NextAuth.js
- Anthropic Claude API (Sonnet)
- pdf-parse & mammoth

## Setup Instructions

1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up your environment variables by copying `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Fill in your `ANTHROPIC_API_KEY`, `NEXTAUTH_SECRET`, and `DATABASE_URL`.
4. Run Prisma DB push:
   ```bash
   npx prisma db push
   ```
5. Run the development server:
   ```bash
   npm run dev
   ```

## Deploy on Vercel

1. Push your code to GitHub.
2. Import the project in Vercel.
3. Add the environment variables (`ANTHROPIC_API_KEY`, `NEXTAUTH_SECRET`, `DATABASE_URL`, `NEXTAUTH_URL`).
4. In the "Build & Development Settings", set the Build Command to `npm run build` (which includes `prisma generate`).
5. Deploy.
