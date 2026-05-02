---
name: scaffold-secret-type
description: 'Scaffold a new secret type in PWM v2. Use when adding a new kind of secret (e.g., password, payment card, SSH key) — generates client-side encrypt/decrypt JS, the DynamoDB item schema, and the matching UI form fields.'
argument-hint: 'Name of the new secret type (e.g., "ssh-key", "api-token")'
---

# Scaffold a New Secret Type

## When to Use
- Adding a new category of secret the app can store and retrieve
- Ensuring encrypt/decrypt, storage schema, and UI stay consistent across all secret types

## Inputs
The argument should be the secret type name (kebab-case), e.g. `ssh-key`.
If not provided, ask the user for:
1. The **type name** (kebab-case slug, e.g. `api-token`)
2. The **fields** it contains (e.g. `label`, `token`, `note`)
3. Which fields are **sensitive** (must be encrypted)

## Procedure

### 1. Client-side JS (`frontend/secrets/<type>.js`)
Create a module that exports:
- `encrypt(fields, aesKey)` — encrypts all sensitive fields with the provided AES key, returns an object safe to POST.
- `decrypt(blob, aesKey)` — decrypts the blob returned from the API, returns plaintext fields.
- `validate(fields)` — basic client-side validation before encryption.

Follow the patterns in existing secret type files (see [assets/secret-type-template.js](./assets/secret-type-template.js)).

**Rules (from [frontend instructions](../../instructions/frontend.instructions.md)):**
- AES key is passed in — never stored or cached.
- Only encrypted blobs leave the client.

### 2. DynamoDB Schema (add to `ARCHITECTURE.md` or a schema doc)
Document the item shape:
```json
{
  "userId": "<string, partition key>",
  "secretId": "<string, sort key — uuid>",
  "type": "<secret type slug>",
  "encryptedData": "<base64 AES-encrypted JSON of sensitive fields>",
  "metadata": { "<non-sensitive display fields only>" },
  "createdAt": "<ISO 8601>"
}
```
Non-sensitive fields (e.g. label, site name) may go in `metadata`. **Never** put plaintext secret values in any attribute.

### 3. UI Form (`frontend/secrets/<type>-form.html` or inline template)
- Bootstrap form with one input per field.
- Sensitive fields use `type="password"` and are never rendered back into the DOM after submission.
- Include a "Save" button that calls `encrypt()` then POSTs to the API.
- Include a "Copy" button for sensitive fields that reads from the decrypted in-memory value only.

### 4. Register the Type
- Add the type slug to the secret-type registry/enum used by the UI and Lambda router.
- Ensure the Lambda handler validates the `type` field against the registry.

## Checklist
- [ ] `encrypt` / `decrypt` functions created and tested in isolation
- [ ] No AES key stored beyond the function call scope
- [ ] DynamoDB schema documented
- [ ] UI form is mobile-friendly (Bootstrap grid)
- [ ] Type registered in the router/enum
