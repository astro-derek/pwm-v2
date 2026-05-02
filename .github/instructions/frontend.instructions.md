---
applyTo: "**/*.html,**/*.js,**/*.css"
---

# Frontend Conventions

## Styling
- Use **Bootstrap** for all layout and components — do not introduce custom CSS frameworks or utility libraries.
- All pages must be responsive and tested at mobile breakpoints.

## JavaScript
- Vanilla JS only — no frameworks (React, Vue, etc.) unless explicitly added to the project.
- Do not use `import`/`export` modules unless a bundler has been configured.

## Encryption (Critical)
- All encryption and decryption must happen **client-side only**.
- Derive the AES key from the passkey in memory; **never store it** (no `localStorage`, `sessionStorage`, cookies, or IndexedDB).
- Discard the derived key immediately after use.
- Never transmit plaintext secrets to the API — only send encrypted blobs.

## Passkey & Biometrics
- Use the [WebAuthn API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API) for passkey registration and authentication.
- Biometric unlock stores only an encrypted copy of the passkey, decrypted locally — nothing sensitive leaves the device.

## API Communication
- All API calls go to AWS API Gateway endpoints via `fetch`.
- Never log or expose secret values in the console or DOM.
