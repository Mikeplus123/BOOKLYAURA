// Lessons that live in the repository. They are the source of truth for these slugs:
// on every Vercel build `scripts/sync-content.ts` pushes them into Supabase automatically.
// Add a lesson: put `<slug>.json` here (export it from /admin → "JSON eksport"), upload its audio to the R2 bucket
// as `<slug>.mp3` (served at /audio/<slug>.mp3), and add one import line below.
import type { SummaryDocument } from "@/lib/types";
import atomicHabits from "./atomic-habits.json";
import sevenHabits from "./7-habits-of-highly-effective-people.json";
import winFriends from "./how-to-win-friends-and-influence-people.json";
import lawsOfPower from "./the-48-laws-of-power.json";
import richDad from "./rich-dad-poor-dad.json";
import psychologyOfMoney from "./the-psychology-of-money.json";

export const LOCAL_SUMMARIES = [atomicHabits, sevenHabits, winFriends, lawsOfPower, richDad, psychologyOfMoney] as unknown as SummaryDocument[];
