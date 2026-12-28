# German A1 A2 B1 Study Set

A free web app for learning German at A1, A2 and B1: 900 flashcards with recorded pronunciation, 44 grammar topics with exercises, mock exams, and your own cards and notes. It starts without an account, every visitor has their own progress, and it works on a phone, also offline.

I'm Yasna, a designer in Munich moving into product management. I built this tool for my own learning first and used it every day. Then I made it reusable for anyone with the same need.

All cards, texts and exercises were written for this app. Nothing comes from a textbook.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. A small database is created in the folder `.data`, and sign-in links are printed in the terminal instead of being emailed. No settings are needed.

| Command         | What it does                                                                                        |
| --------------- | --------------------------------------------------------------------------------------------------- |
| `npm test`      | Checks the content (counts, articles, plurals, audio) and that learners never see each other's data |
| `npm run check` | Checks types and code style                                                                         |
| `npm run build` | Builds the app into `dist`                                                                          |
| `npm start`     | Runs the built app and the API on port 3000                                                         |

## Put it online

The app needs a small server and a PostgreSQL database, so GitHub Pages alone can't host it. The cheapest reliable choice I found is Vercel for the app and Neon for the database. Both have a free plan and connect to GitHub in the browser.

1. On [vercel.com](https://vercel.com), choose **Add New > Project** and import this repository. Keep all settings and press **Deploy**.
2. In the project, open **Storage**, create a **Neon** database, choose the region **Frankfurt**, and connect it to the project. This sets `DATABASE_URL`.
3. Open **Deployments** and press **Redeploy**, so the app can see the database. The tables are created on the first visit.

Vercel gives you an HTTPS address. Every push to `main` publishes again.

Any other server works too: set `DATABASE_URL`, run `npm run build`, then `npm start` behind HTTPS.

### Settings (environment variables)

Only the database is needed. The others switch features on. See [.env.example](.env.example).

| Name                                           | What it is for                                                                                                                                             |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                 | PostgreSQL address. Without it, the app still works, but progress stays in the browser only, and the app says so.                                          |
| `SESSION_SECRET`                               | Signs the learner cookie. If it's empty, one is made and kept in the database.                                                                             |
| `APP_URL`                                      | Public address for sign-in links and link previews. Found automatically on Vercel.                                                                         |
| `RESEND_API_KEY`, `EMAIL_FROM`                 | Sign-in by email through [Resend](https://resend.com). Without them, sign-in is hidden.                                                                    |
| `ANTHROPIC_API_KEY`                            | Flashcards from a photo. Without it, the feature is hidden.                                                                                                |
| `PHOTO_MODEL`                                  | The Claude model that reads photos.                                                                                                                        |
| `PHOTO_LIMIT_PER_LEARNER`, `PHOTO_LIMIT_TOTAL` | Photo readings per day, for one visitor (10) and for everybody (200). They cap what the feature can cost. Also set a spending limit in the Claude Console. |
| `TRUST_PROXY`                                  | Only for `npm start` behind your own proxy.                                                                                                                |

Keys stay on the server. They never reach the browser.

## Change the cards and grammar

Edit the JSON files in [content](content). [content/README.md](content/README.md) explains the fields and the rules. Then run `npm test`.

## Record the audio again

Every built-in word, example and phrase has a recording: 1,993 MP3 files, 18.5 MB together, about 9 KB each (mono, 40 kbps). A learner only downloads what they play. After that, the browser keeps it.

The voice is [Thorsten](https://www.thorsten-voice.de) (CC0), spoken by [Piper](https://github.com/OHF-Voice/piper1-gpl). After changing a German text:

```bash
pip install piper-tts        # also needs ffmpeg
npm run audio -- FOLDER_WITH_THE_VOICE
```

The folder must hold `de_DE-thorsten-high.onnx` and `de_DE-thorsten-high.onnx.json`. One place to get them is [vits-piper-de_DE-thorsten-high.tar.bz2](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-de_DE-thorsten-high.tar.bz2). Only new texts are recorded, and recordings without a text are deleted.

## How it's built

- **App:** React, TypeScript, Vite, Tailwind and shadcn/ui, in `src`. All interface text is in `src/i18n/en.ts`.
- **API:** a small Hono server in `server`. It runs as one Vercel function or as a plain Node server.
- **Shared rules:** `shared` holds the types, card colours and answer checks for the app, the server and the tests.
- **Local first:** the app works from a copy in the browser and sends changes in the background. Changes made offline are sent later. If two devices change the same card, the newest change wins.

### Data model

A visitor gets a random learner ID in a signed cookie that scripts can't read. The server takes the ID only from that cookie, never from a request.

| Table                          | One row per                                                 |
| ------------------------------ | ----------------------------------------------------------- |
| `learners`                     | person or browser, with an email only after sign-in         |
| `card_marks`                   | card marked Know or Not yet                                 |
| `grammar_reads`                | grammar topic marked as read                                |
| `exercise_results`             | exercise answered                                           |
| `mock_attempts`                | exam taken, with its answers                                |
| `custom_cards`, `custom_notes` | own card or note                                            |
| `prefs`                        | last level and last place                                   |
| `login_tokens`                 | unused sign-in link, stored as a hash, valid for 20 minutes |
| `rate_limits`                  | counter with a hashed key, deleted after two days           |
| `app_config`                   | the generated cookie secret                                 |

Every learner table has the key `(learner_id, id)`. Reset and delete only touch the learner in the cookie. `tests/isolation.test.ts` checks this with separate visitors. Signing in merges the progress of the browser into the account.

## Privacy

- No tracking, no advertising, no analytics.
- Stored: marks, results, own cards and notes, and an email address after sign-in.
- Photos are made smaller in the browser, sent to Anthropic for reading, and never written to a disk or database by this app. The default model needs 30-day data retention at Anthropic, so Anthropic can keep requests for up to 30 days. The app says this on the upload page and in About.
- Settings has an export (JSON and CSV), a reset, and a full delete.

If you publish your own copy in the EU, check whether you also need an imprint and a fuller privacy policy.

## Choices

- **Vite and a small API instead of Next.js.** The app is one interactive client that must work offline, so server rendering would add parts without a benefit.
- **PostgreSQL everywhere.** Local work and tests run the same SQL with PGlite, so nothing changes when it goes online.
- **"To learn" is the default filter.** It shows every card you haven't marked Know.
- **Plural-only nouns such as "die Eltern" have no colour.** Their "die" isn't feminine, and pink would teach the wrong thing.
- **Wrong capitals, "ae" for "ä" and missing full stops count as right** in exercises.

## Known limits

- The recordings are made by a computer voice. A word can sound slightly off.
- No native speaker has proofread the German yet.
- Only cards you add yourself use the device's voice. If the device has none, the app says so and explains what to do.
- An app inside another app (Telegram, Instagram) has its own cookies, so progress there is separate from Safari or Chrome until you sign in.
- Sound can't be confirmed by software alone. The voice check in About therefore also asks what you heard.
- Lighthouse on the study page (mobile, on a test machine, not on the live address): Performance 97 to 99, Accessibility 100, Best Practices 100.

## Licences

The voice Thorsten is CC0. The font Atkinson Hyperlegible Next is under the SIL Open Font License.
