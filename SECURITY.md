# Security and privacy

Short version: BrickLedger keeps everything on your computer and nobody else can get to it.

## Where your stuff goes

Your whole collection (sets, prices, sales, boxes, instructions) is saved in one file on your computer: `server/data/brickledger.db` inside the BrickLedger folder. It never gets sent anywhere.

The only time BrickLedger touches the internet is to download set pictures from [Rebrickable](https://rebrickable.com) the first time you see a set. It only ever talks to Rebrickable's image server, and it doesn't send anything about you or your collection, just which picture it wants.

## Who can open it

Only you, on the computer it's running on. BrickLedger ignores anything coming from other devices on your Wi-Fi or from the internet. It also blocks other websites you have open from poking at it behind your back.

That's why there's no login. There's nothing to log into from anywhere else.

**Don't try to share it over your network or put it online.** It isn't built for that, and anyone who could reach it would be able to see and change your collection.

## Importing files

When you import a BrickEconomy CSV or an Excel sales sheet, BrickLedger checks the file before reading it. It rejects files that are huge, have way too many rows, or are built to crash or trick it. You also get to preview everything before it's added.

Still, only import files you made yourself or got from a source you trust.

## Exporting files

Exported CSVs are made safe to open in Excel or Google Sheets, so nothing in your notes or set names can sneak in a spreadsheet formula.

Keep in mind exports include whatever you put in BrickLedger, like prices and notes. Think before sharing them. If you just want a list of sets, use **Hide prices** on the Exports page.

## Keeping your data safe

- **Back up `server/data/brickledger.db`** now and then. If that file is lost, your collection is too.
- Keep BrickLedger updated so you get any fixes.
- If you're sharing your own copy of the code (on GitHub or anywhere else), don't include the `server/data` folder. It's already set up to be left out, but double check.

## Found a problem?

If you think you've found a security issue, please don't post it publicly and don't include your database or anything personal. Send a private message to the repository owner on [GitHub](https://github.com/HaydenLongerich) explaining what happened and how to make it happen again.
