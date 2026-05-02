# Architecture

## Introduction
This is a secret management utility that allows the user to register a passkey
to be used to encrypt secrets with an AES key which is never stored.

## General functionality
- User registers with their username, passkey.
- User can generate new encrypted passwords locally using the passkey derived AES key.
- These secrets must be saved to the database in encrypted form. No plain text 
secrets at rest or in transit.
- User can retrieve and decrypt secrets using their passkey. The passkey is encrypted
locally and unlocked via biometrics.
- User can login on multiple devices and decrypt their data using their passkey.
- User can register biometrics across multiple devices.

## Key Derivation
The passkey is used to derive an AES-256-GCM encryption key entirely on the client:
1. The passkey string is encoded as UTF-8 and imported via `crypto.subtle.importKey` as raw key material.
2. `crypto.subtle.deriveKey` with **PBKDF2** is used to derive a 256-bit AES-GCM key.
   - Salt: a per-user random value (16 bytes) stored in DynamoDB (non-secret).
   - Iterations: 310,000 (OWASP 2023 recommendation for PBKDF2-SHA-256).
   - Hash: SHA-256.
3. The derived `CryptoKey` is held in memory for the duration of the operation and then discarded — it is **never stored** in `localStorage`, `sessionStorage`, IndexedDB, or transmitted over the network.
4. Each encrypted value uses a unique random IV (12 bytes for AES-GCM), prepended to the ciphertext before Base64-encoding.

## Biometric Device Registration
Biometrics are used as a convenience unlock — they do not replace the passkey:
1. On first biometric setup, the user authenticates with their passkey.
2. The passkey is encrypted with a device-bound key stored in the platform authenticator (via WebAuthn).
3. The encrypted passkey is stored locally (e.g. `localStorage`) — it never leaves the device.
4. On subsequent logins, the platform authenticator decrypts the passkey locally after biometric verification, and the normal key-derivation flow proceeds.
5. Each device maintains its own encrypted passkey; registering biometrics on a new device requires passkey authentication first.

## User Interface
The user interface must provide the following:
- must be basic HTML, javascript, css built with Bootstrap.
- must be mobile friendly.
- must provide registration functionality where the user can register their username
and passkey. The passkey can be the same as the password to login.
- must provide login functionality. Login can be via username / passkey or biometrics
on pre-registered devices.
- must provide logout functionality.
- must provide biometric option to login and encrypt / decrypt secrets.

## HTTP API
Communication with the back-end database must be via HTTP API using AWS API Gateway.

### API Routes

| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/register` | Create a new user account; returns `userId` and PBKDF2 salt |
| POST | `/auth/login` | Verify username/passkey (HMAC challenge); return session token |
| POST | `/auth/logout` | Invalidate session token |
| GET | `/secrets` | List all secrets for the authenticated user (metadata only, no encrypted blobs) |
| POST | `/secrets` | Save a new encrypted secret |
| GET | `/secrets/{secretId}` | Retrieve a single encrypted secret blob |
| PUT | `/secrets/{secretId}` | Update an existing encrypted secret |
| DELETE | `/secrets/{secretId}` | Delete a secret |
| POST | `/secrets/import` | Bulk-import an array of pre-encrypted secrets |

All routes except `/auth/register` require a session token (e.g. `Authorization: Bearer <token>`).

## Back end 
- The website and API must be served by AWS Lambda.
- A single Lambda function handles all routes, dispatching by `method + path`.
- Input validation is performed at the Lambda boundary before any DynamoDB operation.
- Error responses always use the shape `{ "error": "<message>" }` and never include stack traces.

## Database
- The back-end database must be AWS DynamoDB.

### DynamoDB Table: `pwm-users`
| Attribute | Type | Role |
|-----------|------|------|
| `userId` | String | Partition key |
| `username` | String | Unique (enforced via conditional write) |
| `pbkdf2Salt` | String (Base64) | Used client-side for key derivation |
| `createdAt` | String (ISO 8601) | |

### DynamoDB Table: `pwm-secrets`
| Attribute | Type | Role |
|-----------|------|------|
| `userId` | String | Partition key |
| `secretId` | String (UUID) | Sort key |
| `type` | String | Secret type slug (`password`, `payment-card`) |
| `encryptedData` | String (Base64) | AES-GCM encrypted JSON of all sensitive fields |
| `metadata` | Map | Non-sensitive display fields only (e.g. label, site) |
| `createdAt` | String (ISO 8601) | |
| `updatedAt` | String (ISO 8601) | |

> **Rule:** No plaintext secret value ever appears in any DynamoDB attribute.

### DynamoDB Table: `pwm-sessions`
| Attribute | Type | Role |
|-----------|------|------|
| `sessionToken` | String | Partition key |
| `userId` | String | Owner |
| `expiresAt` | Number (epoch seconds) | Used with DynamoDB TTL to auto-expire sessions |

## Types of secret
The application must support the following types of secret:
- **password** — fields: `label`, `username` (metadata), `password` (encrypted)
- **payment-card** — fields: `label`, `cardholderName` (metadata), `number`, `expiry`, `ccv` (all encrypted)

Each secret type has a corresponding client-side JS module (`frontend/secrets/<type>.js`) that exports `encrypt`, `decrypt`, and `validate`. See the `scaffold-secret-type` skill for the implementation pattern.

## Import functionality
The application must allow the user to bulk upload secrets from another
utility via csv. 
- unencrypted data must never leave the browser.
- allow the user to select a csv and parse it for fields that might match the 
attributes for the various secret types.
- present the data to the user for confirmation before any network call is made.
- encrypt each secret client-side before POSTing to `/secrets/import`.
- store the entries in the remote database.
- Supported CSV formats: generic (auto-mapped) and direct exports from common password managers (1Password, Bitwarden, Chrome).

## Project Structure

```
pwm-v2/
├── frontend/
│   ├── index.html          # Login / registration page
│   ├── vault.html          # Main secrets vault UI
│   ├── js/
│   │   ├── auth.js         # Registration, login, biometric flows
│   │   ├── crypto.js       # Key derivation, encrypt/decrypt helpers
│   │   ├── api.js          # fetch wrappers for all API routes
│   │   └── secrets/        # Per-type encrypt/decrypt/validate modules
│   │       ├── password.js
│   │       └── payment-card.js
│   └── css/
│       └── app.css         # Minimal overrides on top of Bootstrap
├── lambda/
│   ├── handler.js          # Entry point — routes requests to controllers
│   ├── auth.js             # /auth/* route handlers
│   ├── secrets.js          # /secrets/* route handlers
│   └── db.js               # DynamoDB client and query helpers
├── infra/
│   ├── main.tf             # Provider and backend config
│   ├── lambda.tf           # Lambda function + IAM role
│   ├── api_gateway.tf      # API Gateway routes
│   └── dynamodb.tf         # Table definitions
├── .github/
│   └── workflows/
│       └── deploy.yml      # GitHub Actions pipeline
└── ARCHITECTURE.md
```


## CI/CD
- **IaC:** Terraform — table definitions, Lambda function, API Gateway routes, and IAM roles are all managed as code in `infra/`.
- **Pipeline:** GitHub Actions
  - `push` to `main` → run tests → `terraform apply` to deploy Lambda + API Gateway.
  - AWS credentials are stored as GitHub Actions secrets (never in code).
  - The `infra/` folder contains all Terraform configuration; no manual console changes.