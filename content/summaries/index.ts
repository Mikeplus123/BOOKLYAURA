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
import dieWithZero from "./die-with-zero.json";
import teachYouToBeRich from "./i-will-teach-you-to-be-rich.json";
import intelligentInvestor from "./the-intelligent-investor.json";
import millionaireFastlane from "./the-millionaire-fastlane.json";
import millionaireNextDoor from "./the-millionaire-next-door.json";
import totalMoneyMakeover from "./the-total-money-makeover.json";
import richestManInBabylon from "./the-richest-man-in-babylon.json";
import yourMoneyOrYourLife from "./your-money-or-your-life.json";

export const LOCAL_SUMMARIES = [
  atomicHabits,
  sevenHabits,
  winFriends,
  lawsOfPower,
  richDad,
  psychologyOfMoney,
  dieWithZero,
  teachYouToBeRich,
  intelligentInvestor,
  millionaireFastlane,
  millionaireNextDoor,
  totalMoneyMakeover,
  richestManInBabylon,
  yourMoneyOrYourLife,
] as unknown as SummaryDocument[];
