# Handover

## What was built

- 900 flashcards (300 per level) with flip, Know and Not yet, shuffle, filters, search and colours
- 44 grammar topics (12, 14, 18) with 264 exercises that are corrected at once
- A 20-question mock exam per level with score and review
- 1,993 recordings, 18.5 MB together
- Own cards, own notes, and flashcards from a photo
- Separate progress for every visitor without an account, optional sign-in by email, export, reset and delete
- An installable app that also works offline

The choices behind it are in the [README](README.md#choices).

## What was tested, and what wasn't

Tested in Chromium on a computer, at phone and desktop size: every page, two separate visitors, reset, sign-in on a second device, offline use, and a slow or failing connection. The content and the separation of learners also have automatic tests (`npm test`).

**Not tested yet:**

- Sound on a real iPhone, a real Android phone, Firefox, or inside Telegram or Instagram
- The live address on Vercel and Neon
- Reading a real photo: this needs an API key. The steps around it were tested with a stand-in.
- Sending a real email
- The German itself, by a native speaker. A speech recogniser checked 80 random recordings: it wrote 65 exactly as intended. Most of the rest were single short words that it misheard slightly.

## Try this on a real iPhone

1. Turn silent mode off and the volume up. Open the public link in Safari, pick B1 and tap the speaker on a card.
2. Open **About** and tap **Test the voice**.
3. Send yourself the link in Telegram or Instagram, open it there, and repeat steps 1 and 2.
4. Mark three cards, close Safari, and open the link again. The marks must still be there.
5. Open the link on a second phone. It must start at 0.
6. In Safari, choose **Share > Add to Home Screen**, open the app, turn on flight mode and study.
7. If the photo feature is on, photograph a page and check the cards before you save them.

## Three next steps, if real people use it

1. **Ask a native speaker to check the cards and the audio**, starting with A1. Wrong German costs trust faster than anything else.
2. **Bring cards back at the right time.** Not yet cards return soon, known cards after days or weeks. This is what makes flashcards work in the long run.
3. **Watch five learners use it on their own phones**, then decide what to build next.
