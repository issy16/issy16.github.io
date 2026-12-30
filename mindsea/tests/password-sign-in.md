# Password sign-in

**Rule:** On the **Sign in** screen, under the Google button, a quiet text button **Sign in with email and password ▾** opens Email, Password and **Sign in** in the same dialog. It starts closed. Clicking it again closes it, and the arrow points up while it's open (▴). Opening it moves focus to Email. It's a real button with `aria-expanded` and `aria-controls`, so Enter and Space toggle it; Enter in a field submits. The fields are a form with `autocomplete="username"` and `autocomplete="current-password"`, so password managers fill both. Every failure keeps the form open and the email, clears the password, and puts the reason in the dialog's message line: wrong credentials (400 `invalid_credentials`, which never says whether the email or the password was wrong) say "Email or password is wrong."; anything else (too many tries, no connection, server trouble) says the page's general "Sign-in didn’t work. Try again." Success signs in with `signInWithPassword`, closes the dialog and follows the usual path: Terms if due, then back to `oauth/consent/` when the person came from there. The **Create account** screen stays Google-only and never shows it. The Google button, "New to Mindsea? Create an account" and the Terms line are unchanged; the magic-link form stays off. It's for accounts that already have a password (the app reviewer's); `PASSWORD_SIGN_IN = false` in index.html hides it.

Run [password-sign-in.test.js](password-sign-in.test.js) **signed out** on http://localhost:8000/mindsea/ (fake server in memory; restores storage and reloads). Check H1–H2 by hand. The way back to the consent page is also in [oauth-connect.md](oauth-connect.md); the dialog itself in [sign-in-policies.md](sign-in-policies.md).

| # | Do | Expected |
|---|---|---|
| 1 | Open Sign in | "Sign in with email and password ▾" under the Google button; the form is closed; `aria-expanded="false"`, `aria-controls="pwForm"` |
| 2 | Click it, then click it again | Opens (▴, `aria-expanded="true"`), then closes (▾, `false`) |
| 3 | Open it | Focus is on Email |
| 4 | Look at the parts | A `<button type="button">`; the fields sit in a `<form>` with a submit button, so Enter submits |
| 5 | Look at the fields | Email `autocomplete="username"`, Password `autocomplete="current-password"` |
| 6 | Switch to Create an account | The option isn't there; back on Sign in it is, closed |
| 7 | Look at the rest of the dialog | "Sign in with Google", "Continue without an account", "New to Mindsea? Create an account" as before; the magic-link form hidden |
| 8 | Wrong password | Form stays open, email kept, password cleared, "Email or password is wrong." (warning colour), focus on Password |
| 8a | Too many tries (429) | "Sign-in didn’t work. Try again.", email kept, password cleared |
| 8b | No connection (a returned fetch error, or a thrown one) | "Sign-in didn’t work. Try again.", email kept, password cleared |
| 9 | Right password, coming from oauth/consent/ | `signInWithPassword({ email, password })` once; dialog closes; signed in; goes to `oauth/consent/?authorization_id=…` |
| H1 | By keyboard: Tab to the button, Enter, type, Enter | Opens with Enter and Space; Enter in Password signs in |
| H2 | With a password manager | It offers to fill both fields |
