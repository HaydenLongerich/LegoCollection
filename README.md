# BrickLedger

A little app for keeping track of your LEGO. What you own, what you paid, what it's worth now, and what you've sold.

It runs in your browser but everything stays on your computer. No account, no cloud, nothing gets uploaded anywhere.

## What it does

- Add sets by searching a built-in catalogue of pretty much every LEGO set ever made (works offline)
- Track what you paid, what each set is worth, its condition, and whether it's built
- Mark sets as keeping or for sale, and see totals for each
- Log sales and see what you actually made after costs
- Browse your collection as a gallery with pictures, grouped by theme
- Speed Champions completion tracker (6 stud, 8 stud and polybags) so you can see what you're missing
- Keep separate lists for loose boxes and instruction manuals
- Import your collection from a BrickEconomy CSV export
- Export anything to a spreadsheet (CSV)

## Setting it up

You only have to do this once.

1. **Install Node.** Grab the LTS version from [nodejs.org](https://nodejs.org) and run the installer with the default options. You need version 22.13 or newer.
2. **Download BrickLedger.** Hit the button, then unzip it somewhere you'll remember, like your Documents folder.

   <a href="https://github.com/HaydenLongerich/LegoCollection/releases/download/v2.0.0/BrickLedger-v2.0.0-beta.zip"><img src="assets/download-button.png" alt="Download BrickLedger" width="460"></a>

   Older versions are on the [releases page](https://github.com/HaydenLongerich/LegoCollection/releases).

3. **Open a terminal in that folder.** On Windows, open the unzipped folder, click the address bar, type `powershell` and hit Enter. On a Mac, right click the folder and pick "New Terminal at Folder".
4. **Install and build it** by pasting this in:

   ```
   npm install
   npm run build
   ```

   It takes a minute or two the first time.

## Opening it

In the terminal (in the BrickLedger folder), run:

```
npm start
```

Then go to **http://127.0.0.1:5174** in your browser. Bookmark it.

Leave the terminal window open while you're using it. When you're done, close it or press Ctrl+C.

## Getting started

- Hit **+ Add a set**, then **Browse** to search the catalogue. It fills in the name and theme for you, you just add what you paid.
- Sets marked with the condition **Collection** show up in the **My Collection** gallery.
- Already using BrickEconomy? Export your sets from there as a CSV, then go to **Exports** and click **Import BrickEconomy CSV**. You get to preview everything before it's added.
- Sold something? Select it in **All Sets** and hit **Mark sold**, or use **Record a sale** on the Overview page.

## Your data

Everything is saved in one file: `server/data/brickledger.db` inside the BrickLedger folder.

**Back that file up now and then** (copy it to a USB stick, OneDrive, wherever). If you ever move to a new computer, set BrickLedger up again and drop your copy back in the same spot.

Set pictures are downloaded from Rebrickable the first time you see them, then saved so they load instantly and work offline after that.

## Updating to a new version

1. Download the new ZIP and unzip it.
2. Copy your `server/data` folder from the old version into the new one.
3. Open a terminal in the new folder and run `npm install`, `npm run build`, then `npm start`.

## Something's not working

- **"npm is not recognized"**: Node isn't installed, or you need to close and reopen the terminal after installing it.
- **It says the port is already in use**: something else is using 5174. Run it on another port with `$env:API_PORT=5175; npm start` (Windows) or `API_PORT=5175 npm start` (Mac), then go to http://127.0.0.1:5175.
- **The page won't load**: make sure the terminal window is still open and `npm start` is running.
- **Some pictures say "image unavailable"**: you're probably offline, or that set just doesn't have a picture. They'll show up next time you're online.
- **You see `npm warn` messages during install**: those are normal, you can ignore them.

Still stuck? [Open an issue](https://github.com/HaydenLongerich/LegoCollection/issues) and describe what happened. Please don't attach your database or anything with personal info in it.

## Is it safe?

BrickLedger only listens to your own computer, so nobody else on your network or the internet can reach it. There's no login because there's nothing to log into. Only import files you trust. More details in [SECURITY.md](SECURITY.md).

## Want to mess with the code?

It's React and TypeScript on the front, Node and Express on the back, and SQLite for storage. Run `npm run dev` for a live-reloading version at http://127.0.0.1:5180, and `npm run check` to run the type checker, linter and tests. The code is split into `client/`, `server/` and `shared/`.

## Credits

Set data and pictures come from [Rebrickable](https://rebrickable.com). LEGO is a trademark of the LEGO Group, who have nothing to do with this.
