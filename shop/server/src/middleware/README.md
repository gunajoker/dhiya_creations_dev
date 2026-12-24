[<- Back to parent](../README.md)

# middleware

| File | Description |
| --- | --- |
| `auth.js` | JWT signing, `requireAuth`, `requireAdmin` |
| `upload.js` | Product and banner image upload (multer, JPG/PNG/WEBP/GIF, max 3 MB) and file cleanup; `uploadSheet`: in-memory `.xlsx` upload (field `file`, max 2 MB) for the product import |
