# The app

- A public study tool for German A1, A2 and B1. The README explains how it's built, published and edited.
- Yasna built it for their own learning and then made it reusable. Never call Yasna a student, in the app or in any text about it.
- All content is original. Never copy from a textbook such as Motive or Menschen, and never add Yasna's private card set.
- Every visitor is separate. The server takes the learner ID only from the signed cookie, never from a request. Run `npm test` after any change to `server`.
- Sound must never fail silently. Built-in texts use recordings, only a learner's own cards use the device voice, and every failure shows a notice.
- Colours mean something on the cards only: die pink, der blue, das green, verbs yellow, adjectives red, adverbs orange, two articles two colours. No legend and no category labels.
- Never write "works on iPhone" or similar without a test on the real device.

# Design system

- Build screens from the shadcn/ui components in `src/components/ui`. If one is missing, add it with `npx shadcn@latest add <name>` and make touch targets at least 44px.
- Shared app parts are in `src/components/app`, screens in `src/pages`.
- Every colour is a theme variable in `src/index.css`, light and dark. Never write colour values or palette classes such as `bg-blue-500` in components.
- All interface text is in `src/i18n/en.ts`, in simple English with British spelling. Cards and grammar are in `content`.
- Phone first, then desktop.

# Changes and publishing

- Work on a branch and open a pull request into `main`. When a change Yasna asked for is finished and checked, merge it without asking again. Vercel publishes `main`.
- Before each commit, run `npm run check`, `npm test` and `npm run build`.
- When Yasna asks to see the result, get the latest `main`, run `npm run dev`, check that the page loads, and give the localhost address. Leave it running.
- Use simple words with Yasna.
- No keys or passwords in the repository.
