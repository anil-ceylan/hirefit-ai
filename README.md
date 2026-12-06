# HireFit – AI Resume Intelligence

HireFit is an AI-powered tool that analyzes how well a candidate's CV matches a job description.

It simulates an ATS-style analysis by extracting keywords, detecting missing skills, and generating improvement suggestions.

## The Problem

Many candidates submit CVs that are not aligned with job descriptions.  
Recruiters and ATS systems filter resumes based on keywords, skills, and formatting.

Candidates often don't know:

- why their CV is rejected
- which skills they are missing
- how to improve their resume

## The Solution

HireFit analyzes a CV against a job description and generates:

- Alignment score
- ATS-style evaluation
- Skill gap detection
- Keyword extraction
- CV optimization suggestions
- Learning roadmap

## Features

- CV vs Job Description analysis
- ATS scoring engine
- Skill gap detection
- Keyword intelligence
- AI-powered CV optimization
- Learning roadmap generation
- Analysis dashboard

## Tech Stack

Frontend  
React + Vite

AI  
Anthropic Claude (server-side only); deterministic Career Intelligence and Opportunity Radar scoring

Deployment  
Vercel

## Live Demo

https://www.hirefit.co

## Local development and release checks

Use Node.js 24 (the validators use Node module hooks). Install root dependencies with `npm ci` and Express dependencies with `npm ci --prefix server`. Configure local ignored environment files, then run `npm run dev:all` (Vite 5173, API 3000).

Required Supabase variable names: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. AI requires server-only `ANTHROPIC_API_KEY`; optional model overrides are documented in `.env.example`. Company web research additionally uses `TAVILY_API_KEY`. Never put server credentials in `VITE_*` variables.

Run `npm run build`, `npm run lint`, and the focused `scripts/validate-*.mjs` checks relevant to a change. The Express package's `npm test` is a placeholder, not a backend acceptance suite. Browser validators require Playwright + Edge, intercept external requests, and do not prove live account/payment/AI integration.

Deployment uses Vercel's existing ten API functions and narrow rewrites in `vercel.json`. Production deployment requires a separately reviewed preview and approval. Do not run the production-state baseline SQL against an existing production database; see `supabase/baseline/20261010120000/ADOPTION.md`.

Release audit and known integration limitations: [December 6 release review](docs/releases/2026-12-06-release-review.md).

## Screenshots

Landing page  
Dashboard  
Analysis report

## Future Roadmap

- Authentication and saved analyses are implemented; authenticated live acceptance is a separate release gate.
- recruiter mode
- public shareable reports
- Billing reconciliation: authoritative payment entitlement is intentionally blocked pending review; do not present checkout as verified.
- team collaboration features
