# Adding a book summary to Bookly

There are two ways to add a lesson. Both end up in Supabase and on the live site.

| | **A. Admin page** (no coding) | **B. Repository** (version-controlled, recommended for final lessons) |
|---|---|---|
| Where | `your-site/admin` | `content/summaries/<slug>.json` + `<slug>.mp3` in the R2 bucket |
| Goes live | immediately on **Saqlash** | on the next push to `main` (Vercel build syncs it to Supabase) |
| Good for | drafting, quick fixes | the official version of each lesson |

---

## What you need for each book

1. **English narration text**, exactly as it is spoken in the audio.
2. **Uzbek translation**, in the same order (sentence-for-sentence by meaning).
3. **Audio file** (MP3).
4. Title, author, topic, level, and the attribution/rights note.

Mark sections with a heading line, in both texts if you like:

```
## Goals and systems | Maqsadlar va tizimlar
Clear distinguishes between goals and systems. A goal describes the result you want...
```

## A. Using the admin page

1. Open `/admin` and choose **Yangi dars**.
2. **1. Ma’lumot:** fill in the title, Uzbek title, author, slug, topic, level, cover colour, intro, "what you'll learn" points and the attribution note.
3. **2. Matn kiritish:** paste the English text and the Uzbek translation.
   - The preview shows how sentences pair up. Red means the counts differ in that section, so fix the text and the preview updates live.
   - When it all matches, press **Matnni darsga qo‘llash**.
4. **3. Matn va tarjima:** read through it and fix any sentence directly.
5. **4. Audio va sinxron:** press **Audio yuklash** to upload the MP3, then press **Avtomatik sinxronlash**.
   - Every sentence gets its start and end time in about 2 seconds.
   - Press ▶ on a few sentences to check them. Nudge any with − / + (0.1 s).
   - If the audio has music or no clear pauses, use the manual mode instead: press **Boshlash** and tap Space at the start of each sentence.
6. **5. Lug‘at va savollar:** add 6–8 vocabulary words (each must appear in the text), 3 questions and the takeaway.
7. **6. Tekshirish va saqlash:** fix any red items, choose **Bepul / Premium**, tick **Nashr qilish** and press **Saqlash**.

To keep a permanent copy in GitHub, press **JSON eksport** and follow B below.

## B. Adding it to the repository

1. Save the lesson as `content/summaries/<slug>.json`. **JSON eksport** from the admin page gives you this file.
2. Upload the audio to the Cloudflare R2 bucket **bookly-audio** as `<slug>.mp3` (top level, no folder) and set `"audio": { "url": "/audio/<slug>.mp3", "durationSec": … }` in the JSON.
   The site serves `/audio/<slug>.mp3` through `app/audio/[file]/route.ts`: it checks the listener may hear the lesson (free, or Premium) and redirects to a signed R2 link that expires within an hour. Audio files are not kept in the repository.
3. Add one import line to `content/summaries/index.ts`.
4. Run the checks:
   ```bash
   npm test
   ```
   They check that every sentence pairs up, that every vocabulary word appears in the text, that the timings fit the audio, that the file is registered and that the audio address matches the slug.
5. Commit and push to `main`. Vercel builds the site, and `scripts/sync-content.mts` copies the lesson into Supabase automatically.

### Cover artwork (optional)

Put the image in `public/covers/<slug>.webp` (3:4 portrait, e.g. 1086×1448) and set `"coverImage": "/covers/<slug>.webp"` in the JSON. Without it, Bookly draws a coloured cover from `coverColor`. In `/admin` the same field is **Muqova rasmi (URL)**.

### Uzbek / Russian narration (optional)

A lesson can carry extra narrations of the same text. Learners switch between them with the **EN · UZ · RU** buttons in the player, and the highlighted sentence stays in sync.

1. Add the Russian text to each sentence as `"ru": "…"` (and `"ru"` to each section heading). The Uzbek audio uses the existing `"uz"` text, so make it match the narration word for word.
2. Upload the audio to the R2 bucket as `<slug>.uz.mp3` / `<slug>.ru.mp3`.
3. Add the tracks under `content.audioAlt`, with one `[start, end]` per sentence id:
   ```json
   "audioAlt": {
     "ru": { "url": "/audio/<slug>.ru.mp3", "durationSec": 305.0, "timings": { "s1-1": [0, 2.66], "s1-2": [2.79, 9.67] } }
   }
   ```
   The timings come from the same pause detection as the admin **Avtomatik sinxronlash** (`autoSync` in `lib/autosync.ts`).
4. Add `"ru"` to `languages` so the RU badge shows. `npm test` checks that every sentence has a timing and that the addresses match the slug.

### How the sync behaves

- A repository lesson is written to Supabase only when its JSON file **changed** since the last sync.
- If you edit a repository lesson in `/admin` and the JSON hasn't changed, your admin edits are kept. If you later change the JSON, the repository version wins.
- To delete a lesson that came from the repository:
  1. remove its JSON file and its import line;
  2. add its slug to `content/summaries/retired.json`.
- Commands:
  - `npm run sync` does the same as the build step.
  - `npm run seed` overwrites every repository lesson in Supabase.

Both need `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set, in `.env.local` locally or in Vercel's environment variables.

### Word-exact timing (optional)

The admin auto-sync is usually within a few hundredths of a second. For audio where it struggles, there is an exact, speech-recognition-based tool:

1. Install it once:
   ```bash
   pip install pocketsphinx
   ```
2. Run it on the lesson and its audio:
   ```bash
   python scripts/align-audio.py content/summaries/<slug>.json public/audio/<slug>.mp3
   ```
It writes start/end times into the JSON. If a name is unknown, it tells you which word, and you add a pronunciation with `--word aziz="AH Z IY Z"`.

## Rights checklist (before publishing)

- Show the attribution: an independent Bookly summary, the author credit, and that it is not endorsed.
- Keep a rights record for each title (licence or legal opinion).
- Have a native speaker review the Uzbek translation.
- Listen to the full audio track once and check names, missing words and clipped endings.

## Order, Free / Premium, Eksklyuziv and the book of the week

These are marketing choices, so they live in the database and are changed in **/admin → Katalog**, not in the JSON files:

- **Kutubxona tartibi**: Qo‘lda (the list order), Yangidan eskiga, Avval bepul or Avval Premium. Inside each group the manual order is kept.
- **Tanlangan kitob**: the book shown as *Hafta kitobi* or *Oy kitobi* on the home page and at the top of the library, with an optional note.
- **Per book**: Bepul / Premium, the *Eksklyuziv* badge, and ↑ / ↓ to move it.

The repository sync (`npm run sync`, run on every build) writes `isFree`, `isExclusive` and `sortOrder` from the JSON only when a lesson is first inserted. After that, the admin settings win and a redeploy never resets them.

Needs migration `supabase/migrations/0008_catalog_merchandising.sql` (run once in the Supabase SQL editor). It adds the `is_exclusive` column and the `site_settings` table, and applies the launch lineup once: 5 free books (Atomic Habits, 7 Habits, How to Win Friends, Rich Dad Poor Dad, The Psychology of Money), with the first three marked Eksklyuziv.
