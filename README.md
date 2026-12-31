# Memory Lane

A small 2D browser game about photos and memories. Walk around the map, find every photo, read its note, and cheer up Ginura, who is waiting in the middle of the map.

Built with TypeScript, Vite and the HTML canvas.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer (the LTS version is fine) and [Git](https://git-scm.com).

1. Download the project:

   ```bash
   git clone https://github.com/Ginura1256/nimmi1.git
   cd nimmi1
   ```

2. Install what it needs:

   ```bash
   npm install
   ```

3. Start the game:

   ```bash
   npm run dev
   ```

4. Open the link shown in the terminal, usually <http://localhost:5173>.

Press `Ctrl + C` in the terminal to stop it.

## How to play

| Action | Computer | Phone |
| --- | --- | --- |
| Move | `W` `A` `S` `D`, arrow keys, or click where to go | Joystick, or tap where to go |
| Open a photo or talk | `E` or `Space` | Button at the bottom right |
| Open the album | `Tab` | Album button |
| Close a window | `Esc` | × button |

Orange photo stands still have a note to read. Green ones are done. Progress is saved in the browser, so a refresh does not lose it. To play again from the beginning, open the album and choose **Start over**.

## Make it your own

| To change | Edit |
| --- | --- |
| Photo titles, notes and dates | `public/photos/manifest.json` |
| The photos themselves | Add them to `public/photos/`, then list them in `manifest.json` |
| The letter | `src/letter.ts` |
| What the characters say | `src/npcs.ts` |
| The music | Replace `public/music/bgm.mp3` |

In `manifest.json`, `zone` sets where a photo appears: `meadow`, `lakeside`, `pinewood` or `overlook`.

## Put it online

```bash
npm run build
```

This creates the finished game in the `dist` folder. Upload that folder to any static web host. To check it first, run `npm run preview`.

## If something goes wrong

- **`npm` is not recognized:** install Node.js, then open a new terminal.
- **Errors about `rollup` or `esbuild` on Mac or Linux:** delete the `node_modules` folder and run `npm install` again.
- **Your photos are replaced by drawings:** `manifest.json` has a typing mistake, usually a missing comma or quote mark.
- **No music:** click anywhere on the page, then check the volume slider at the top.
