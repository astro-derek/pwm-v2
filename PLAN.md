# Implementation Plan

See [ARCHITECTURE.md](./ARCHITECTURE.md) for design decisions, schemas, and conventions.

## Phases

### Phase 1 — Infrastructure Foundation
Stand up the AWS infrastructure so every subsequent phase can deploy and test against real services.

**Tasks**
- [ ] `infra/main.tf` — configure AWS provider and Terraform S3/DynamoDB backend
- [ ] `infra/dynamodb.tf` — define `pwm-users`, `pwm-secrets`, `pwm-sessions` tables (with TTL on sessions)
- [ ] `infra/lambda.tf` — Lambda function (Node.js runtime), execution role, and least-privilege IAM policy for the three tables
- [ ] `infra/api_gateway.tf` — HTTP API, `$default` route to Lambda, `$default` stage with auto-deploy
- [ ] `.github/workflows/deploy.yml` — CI pipeline: lint → `terraform plan` on PR, `terraform apply` on merge to `main`
- [ ] Store `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` as GitHub Actions secrets

**Done when:** `terraform apply` succeeds and a `curl` to the API Gateway URL returns a 404 from the Lambda stub.

---

### Phase 2 — Lambda Skeleton & Static Serving
Wire up the Lambda router and have it serve the frontend files so the two sides can evolve together.

**Tasks**
- [ ] `lambda/handler.js` — request router dispatching on `method + rawPath`
- [ ] `lambda/db.js` — DynamoDB client singleton and shared helpers (`getItem`, `putItem`, `query`, `deleteItem`)
- [ ] Configure Lambda to serve `frontend/` files for non-API paths (embed as part of the deployment package or via a pre-signed S3 URL approach)
- [ ] `frontend/index.html` — Bootstrap shell (login + register tabs), no logic yet
- [ ] `frontend/vault.html` — Bootstrap shell (secret list + add button), no logic yet
- [ ] `frontend/css/app.css` — minimal Bootstrap overrides

**Done when:** Visiting the API Gateway URL serves `index.html` in a browser.

---

### Phase 3 — Authentication
Implement register, login, and logout end-to-end.

**Tasks**
- [ ] `lambda/auth.js` — handlers for `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`
  - Register: validate username uniqueness (conditional write), generate `userId` (UUID), generate PBKDF2 salt (16 random bytes), store in `pwm-users`
  - Login: look up user, verify passkey via HMAC challenge, issue session token (UUID), write to `pwm-sessions` with TTL
  - Logout: delete session token from `pwm-sessions`
- [ ] `frontend/js/auth.js` — register form submit, login form submit, logout button, session token stored in `sessionStorage` only
- [ ] `frontend/js/api.js` — `fetch` wrappers that attach `Authorization: Bearer <token>` header

**Done when:** A user can register, log in (receives a session token), and log out via the UI.

---

### Phase 4 — Client-side Crypto
Implement key derivation and the base encrypt/decrypt helpers before any secrets logic.

**Tasks**
- [ ] `frontend/js/crypto.js`
  - `derivedKey(passkey, salt)` — PBKDF2-SHA-256, 310 000 iterations, returns `CryptoKey` (AES-256-GCM)
  - `encrypt(plaintext, aesKey)` — generates random 12-byte IV, returns Base64(`IV || ciphertext`)
  - `decrypt(base64Blob, aesKey)` — splits IV, decrypts, returns plaintext string
- [ ] Unit-test the crypto module in isolation (plain Node.js or browser console) before wiring to UI

**Done when:** `encrypt` → `decrypt` round-trip produces the original value; key is confirmed not stored anywhere after the call returns.

---

### Phase 5 — Secrets CRUD
Wire up the full create/read/update/delete flow for both secret types.

**Tasks**
- [ ] `frontend/secrets/password.js` — `validate`, `encrypt`, `decrypt` (use `scaffold-secret-type` skill)
- [ ] `frontend/secrets/payment-card.js` — `validate`, `encrypt`, `decrypt` (use `scaffold-secret-type` skill)
- [ ] `lambda/secrets.js` — handlers for all `/secrets` routes; validate `type` against registry; store/return only encrypted blobs
- [ ] `frontend/vault.html` — secret list (metadata only), add/edit modals per type, copy-to-clipboard for decrypted sensitive fields
- [ ] `frontend/js/vault.js` — orchestrates: derive key → call secret module → POST/GET/PUT/DELETE via `api.js` → discard key

**Done when:** A logged-in user can add, view (decrypted in-memory), edit, and delete both secret types.

---

### Phase 6 — Biometric Device Registration
Layer biometric unlock on top of the working auth flow.

**Tasks**
- [ ] `frontend/js/auth.js` additions:
  - `registerBiometric()` — after passkey login, use WebAuthn `navigator.credentials.create` to wrap the passkey in a platform authenticator credential; store encrypted passkey in `localStorage`
  - `biometricLogin()` — call `navigator.credentials.get`, decrypt passkey locally, proceed with normal key derivation
- [ ] UI: add "Enable biometrics on this device" button (shown post-login), "Use biometrics" login option (shown if device is registered)
- [ ] Guard: biometric option only rendered if `localStorage` has an encrypted passkey entry for the device

**Done when:** On a biometric-capable device, a user can log in without typing their passkey.

---

### Phase 7 — CSV Import
Bulk import of secrets from external password managers.

**Tasks**
- [ ] `frontend/js/import.js`
  - Parse CSV client-side (`FileReader` + manual CSV parser — no library dependencies)
  - Auto-detect column mapping for 1Password, Bitwarden, Chrome CSV formats; fall back to manual mapping
  - Render confirmation table showing mapped fields (sensitive fields masked)
  - On confirm: encrypt each row using the in-memory AES key, POST array to `POST /secrets/import`
- [ ] `lambda/secrets.js` — `POST /secrets/import` handler: validate array, write each item in a `BatchWriteItem` call
- [ ] `frontend/vault.html` — "Import" button linking to import flow

**Done when:** A user can upload a CSV from Chrome/1Password/Bitwarden, confirm the mapping, and see imported secrets in the vault.

---

## Dependency Order

```
Phase 1 (Infra)
  └── Phase 2 (Lambda skeleton + frontend shells)
        ├── Phase 3 (Auth)
        │     └── Phase 4 (Crypto)
        │           └── Phase 5 (Secrets CRUD)
        │                 ├── Phase 6 (Biometrics)
        │                 └── Phase 7 (CSV Import)
        └── (CI/CD already live from Phase 1)
```

## Out of Scope (v2)
- Secret sharing between users
- Password strength generator UI
- Browser extension
- TOTP / 2FA secret type
