[<- Back to parent](../../README.md)

# context

React context providers, wrapped around the app in `../main.jsx` (Toast outermost, then Settings, then Auth, then Cart).

| File | Description |
| --- | --- |
| `ToastContext.jsx` | `ToastProvider` and `useToast()` with `success`, `error` and `info`; auto-dismissing toasts (about 3.5s, errors about 6s), click to dismiss, max 4 visible |
| `SettingsContext.jsx` | Loads public store settings, applies name and colour, provides `money()` formatting |
| `AuthContext.jsx` | Current user, `login`, `register`, `logout`, `applyAuth` (alias `updateUser`: replaces the user and token after a profile change); keeps the token and reacts to expired sessions |
| `CartContext.jsx` | Cart and selected items; guest cart in the browser, logged-in cart saved in the database, merged on login |
