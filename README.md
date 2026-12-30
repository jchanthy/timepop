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

## Before publishing

1. Try the change with `bun run dev:local`.
2. Run `bun run lint` (type check) and `bun run build`. Both should finish without errors.
3. Merge to `main`.
4. In AI Studio, pull the changes from GitHub (Settings → GitHub), check the preview, then publish.
