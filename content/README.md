# Cards and grammar

`cards` and `grammar` hold one JSON file per level. These files are the only source: the app, the audio script and the tests all read them.

**All content here is original.** Every meaning, example, explanation and exercise was written for this app. Please keep it that way: don't copy word lists, texts or exercises from a textbook or a website.

After a change, run `npm test`. It checks the counts, articles, plurals, verb forms, exercises and recordings. A new or changed German text also needs a recording, see "Record the audio again" in the main README.

## A card

```json
{
  "id": "a1-der-bahnhof",
  "topic": "City & travel",
  "kind": "noun",
  "word": "Bahnhof",
  "articles": ["der"],
  "plural": "die Bahnhöfe",
  "meaning": "train station",
  "example": { "de": "…", "en": "…" }
}
```

- `id`: starts with the level. **Never change the ID of a published card**, or everyone loses their mark for it.
- `topic`: the name in the topic filter. Use one that exists, or write a new one.
- `kind`: `noun`, `verb`, `adjective`, `adverb` or `phrase`. It sets the colour of the card.
- `word`: without the article.
- `articles`: nouns only. Two articles give a two-colour card.
- `plural`: nouns only, with "die". Use `null` if there is no plural.
- `pluralOnly`: `true` for nouns such as "die Eltern". They have no colour.
- `forms`: needed for verbs ("er geht, ging, ist gegangen"), optional for adjectives ("größer, am größten").
- `example`: a full sentence with its translation. Every example is used only once.

The tests expect 300 cards per level. If you add more, change the number in `tests/content.test.ts` and `CARDS_PER_LEVEL` in `shared/content.ts`.

## A grammar topic

- `title`, `titleDe`, and `text` (short paragraphs in English)
- `tables`: every row has as many cells as `head`
- `examples`: 3 to 5 sentences with translations
- `mistakes`: `wrong`, `right` and `why`
- `phrases`: useful phrases, can be empty
- `exercises`: at least one of each type, each with a `why`
  - `gap`: a `question` with one `___`, and all accepted `answers`
  - `choice`: three `options` and the `answer`. The app shuffles the options.
  - `build`: the `english` sentence, and `answers`. The first one is cut into words. Add other correct word orders, made of the same words.

Phrases with `...` in them have no recording.
