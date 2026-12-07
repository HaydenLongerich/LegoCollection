# BrickLedger

BrickLedger keeps track of the LEGO sets I own, what I paid, what they're worth, and what I've sold. It runs in your browser and is built with React and Node.

It only runs on your own computer. Nothing goes online, there's no login, and it ignores anything that isn't coming from your own machine.

## Getting it running

You'll need [Node](https://nodejs.org) 22.13 or newer. Then:

```powershell
git clone https://github.com/HaydenLongerich/LegoCollection.git
cd LegoCollection
npm install
npm run dev
```

Open http://127.0.0.1:5180 and you're in. Ctrl+C in the terminal stops it.

## Where your stuff goes

Your data lives in `server/data/`, which is gitignored, so you can't accidentally push your collection.

## The "proper" way to run it

`npm run dev` is great for messing with the code. If you just want to use it:

```powershell
npm run build
npm start
```

Then it's all on http://127.0.0.1:5174.

## Pictures

Pictures load as you scroll. The first time a set shows up it grabs the image from Rebrickable, cuts out the white background and saves a small copy. After that it's instant and works offline.

## If something's already using the port

Set a different one before starting:

```powershell
$env:CLIENT_PORT=5181; npm run dev
```

There's also `API_PORT` (default 5174) for the backend, and `DATA_DIR` if you want your data somewhere else.

## Poking around the code

- `client/` is the React side. Each page has its own file in `client/src/pages`.
- `server/` is the Node/Express side. It handles the database, imports, exports and pictures.
- `shared/` has stuff both sides use, like the form rules and money formatting.
- `Sets/` is the offline set catalogue, so searching for sets works without internet.

Before committing anything, run `npm run check`. It runs the type checker, the linter, the formatter and all the tests in one go. `npm test` runs just the tests.

## Credits

Set data and pictures come from [Rebrickable](https://rebrickable.com). LEGO is a trademark of the LEGO Group, who have nothing to do with this.
