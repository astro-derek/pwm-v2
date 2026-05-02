# Copilot Instructions

## Project Overview

PWM v2 is a **passkey-based secret manager**. See [ARCHITECTURE.md](../ARCHITECTURE.md) for full details.

- Secrets are encrypted client-side using an AES key derived from the user's passkey — the key is **never stored or transmitted**.
- Supported secret types: passwords, payment cards (name, number, expiry, CCV).
- Biometric unlock is supported on pre-registered devices.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla HTML, CSS, JavaScript + Bootstrap (no frameworks) |
| API | AWS API Gateway (HTTP) |
| Backend | AWS Lambda |
| Database | AWS DynamoDB |

## Security Requirements (Non-Negotiable)

- **No plaintext secrets at rest or in transit.** Encryption and decryption happen entirely on the client.
- Passkey-derived AES key must never be stored (memory only, discarded after use).
- All API endpoints must validate input and return no sensitive data.
- Biometric auth stores only an encrypted copy of the passkey, unlocked locally.

## Architecture Conventions

- Frontend is static HTML/CSS/JS served via Lambda — no build tools or bundlers unless explicitly added.
- Bootstrap is used for all UI styling; avoid custom CSS frameworks.
- Lambda handles both the static site serving and the API routes.
- DynamoDB stores only encrypted blobs — no plaintext values in any attribute.

## Development Notes

- This is a greenfield project; establish file/folder structure before adding code.
- Keep frontend, Lambda handler(s), and DynamoDB schema clearly separated.
- Mobile-friendliness is required — test layouts at mobile breakpoints.
