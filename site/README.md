# Unraveled Road: site

The first-visit website for unraveledroad.com. Next.js 14 (app router), React 18, TypeScript, Tailwind 3, framer-motion.

- What to build and why: `../docs/design.md`
- Shared code, tokens and who owns which file: `CONTRACTS.md`

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # unit tests (vitest)
npx tsc --noEmit # type check
npm run build    # production build
npm run start -- -p 3211   # serve the build, then in a second terminal:
node .qa/shots.mjs         # screenshots of the built site into .qa/ (needs Google Chrome)
node .qa/final-shots.mjs   # the review-fix screens and checks into .qa/final/ (serve the build on port 3214 first)
```

Copy `.env.example` to `.env.local` for the WhatsApp number and the call-back webhook. Without them the site runs with clearly marked placeholders.
