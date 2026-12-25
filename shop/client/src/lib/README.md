[<- Back to parent](../../README.md)

# lib

Small helpers shared by the pages.

| File | Description |
| --- | --- |
| `api.js` | `fetch` wrapper that adds the login token and throws readable errors carrying the HTTP status as `err.status` (option `quiet: true`: a 401 is only thrown and does not log the shopper out; used inside the tracking iframes); `imageSrc` for uploaded images; `download(path, fallbackName)` fetches a file from the API with the token and saves it in the browser (used by the Excel exports and template) |
| `format.js` | Status labels and flow, date and address formatting |
