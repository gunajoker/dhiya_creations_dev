[<- Back to parent](../README.md)

# embed

Pages shown inside the order tracking iframes (routes `/embed/...` in `../../App.jsx`, rendered without navbar, banner or footer). They are same origin, so they use the shopper's login token; logged out they show "Please log in to track an order."

| File | Description |
| --- | --- |
| `TrackWidget.jsx` | Order tracker inside the tracking iframe (route `/embed/track`, `?order=ORD-...` searches at once): order number form, result summary, "Delivery progress" table with the five steps, and the nested delivery-partner iframe |
| `PartnerWidget.jsx` | Delivery partner panel inside the nested iframe (route `/embed/partner?order=ORD-...`): partner name, tracking ID, phone, "Copy tracking ID" button and the "Shipment events" table |
| `frameHeight.js` | `useReportHeight` (inside a frame: tells the parent page its height) and `useFrameHeight` (around a frame: the height to give the `<iframe>`), so the frames need no scrollbar |
| `embed.css` | Styles for the two widgets and for the `<iframe>` elements themselves |
