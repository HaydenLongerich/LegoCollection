# Security and privacy

BrickLedger runs on your own computer. The server only listens on `127.0.0.1`,
has no login, and rejects requests whose Host or Origin isn't this machine.
Collection, sales, box and instruction data stays in a local SQLite database
unless you export it.

Don't change `HOST` to expose it on a network: anyone who can reach it could
read and change your data.

## Private files

Never commit these to GitHub:

- `server/data/` (your database and image cache)
- SQLite databases and sidecar files (`*.db`, `*.sqlite*`, `*-wal`, `*-shm`)
- BrickEconomy, collection, sales, box or instruction CSV exports
- `.env` files

The repository `.gitignore` blocks them. Before every push, check with:

```powershell
git status --short
git ls-files server/data
```

The second command should print nothing.

## Import safety

Only import CSV or XLSX files you trust. BrickLedger limits upload size, row
count, spreadsheet expansion (zip bombs), XML entities and internal worksheet
paths, but files from unknown sources should still be treated with care.

## Reporting a vulnerability

Don't open a public issue containing personal data. Contact the repository
owner privately with a description and the minimum steps to reproduce it.
