# TimesPop

A Khmer times-tables learning app (2×1 – 9×9), built with React, Vite and Firebase.

## Preview on your computer

You need [Git](https://git-scm.com/downloads) and [Bun](https://bun.sh/docs/installation).
Use Bun rather than `npm install`, which currently stops on a dependency version conflict.

First time only:

```bash
git clone https://github.com/jchanthy/timepop.git
cd timepop
bun install
```

Every time you want to preview:

```bash
bun run dev:local
```

The app opens at http://localhost:3100 and reloads when you save a file. Press `Ctrl+C` to stop it.

### Which command uses real data?

| Command | Address | Data |
| --- | --- | --- |
| `bun run dev:local` | http://localhost:3100 | This browser only. Sign-in and cloud sync are off. |
| `bun run dev` | http://localhost:3000 | **The live Firebase project.** Scores and profiles are real. |

## Coins and real money (for parents)

Kids earn coins (កាក់) in the games and can ask you to change them into real money. The app only keeps
the record. It never sends money: you give the cash by hand. Coins are off until a parent turns them on.

- **Turn it on:** tap the name button at the top right, then **សម្រាប់ឪពុកម្តាយ**, and choose a 4-digit PIN.
- **Pay:** when a kid asks, a small number appears on the name button. Open the same window, look at what
  the kid did for it, give the cash, and press **បានឲ្យលុយហើយ** (I gave the money).

| Rule | At the start |
| --- | --- |
| 10 right answers in games | 1 coin = 100៛ |
| The same fact right on 3 different days | Half a coin extra |
| Most coins in one day | 10 coins = 1,000៛, for about 100 right answers |
| Most coins from one table in one day | 40% of the daily limit |
| Smallest amount a kid can ask for | 10 coins = 1,000៛ |
| Less than half of the answers right | No coins |

You can change the money and the daily limit in that window. Flashcards give points but no coins,
because nobody checks those answers. Coins never change the points or the ranking.

Good to know:

- Coins are saved only in this browser on this device, never online. Clearing the browser's data deletes them.
- On an iPhone or iPad, first add TimesPop to the Home Screen, then turn coins on inside that app. It keeps
  its own data, and Safari can delete a website's data after 7 days without a visit.
- The local preview and the live site each have their own coins.
- The PIN is a simple lock. Anyone holding the device, also a kid, can tap **ភ្លេចលេខសម្ងាត់?** (forgot PIN) and
  choose a new one. You will notice: your own PIN stops working, and the history shows the change in red.

The rules are in `src/lib/coins.ts`, and `bun run test` checks them.

## Before publishing

1. Try the change with `bun run dev:local`.
2. Run `bun run lint` (type check), `bun run test` and `bun run build`. All should finish without errors.
3. Merge to `main`.
4. In AI Studio, pull the changes from GitHub (Settings → GitHub), check the preview, then publish.
