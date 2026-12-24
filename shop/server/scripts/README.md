[<- Back to parent](../README.md)

# scripts

| File | Description |
| --- | --- |
| `dev-memory.js` | `npm run dev:memory`: starts a local MongoDB (mongodb-memory-server, wiredTiger) that stores its data in `server/.devdata` (or the folder in the optional `DEV_DB_PATH` env var, handy for throwaway test servers), runs the seed with `--demo-if-empty`, then starts the API; stops mongod on Ctrl+C |

The data in `server/.devdata` is kept between restarts (the folder is git-ignored). Demo categories and products are added only when the database is empty, so products you delete do not come back. To reset, stop the server and delete `server/.devdata`; the next start creates a fresh database with the demo data again.
