---
applyTo: "lambda/**,backend/**"
---

# Lambda & Backend Conventions

## Responsibilities
- Lambda serves both the static frontend files and the HTTP API routes.
- Keep route handling and static file serving clearly separated within the handler.

## API Design
- Use AWS API Gateway (HTTP API) — prefer payload format version 2.0.
- Validate all input at the Lambda boundary; reject malformed or missing fields with 400 before touching DynamoDB.
- Return no sensitive data in responses — API responses contain only encrypted blobs, metadata, or status codes.

## DynamoDB
- Store **only encrypted blobs** — no plaintext secret values in any attribute, ever.
- Design keys around the `userId` as the partition key.
- Prefer single-table design; document access patterns before adding new attributes.

## Security
- Never log request bodies that may contain encrypted payloads or user identifiers beyond what is necessary for debugging.
- Enforce least-privilege IAM roles — Lambda execution role should only access its own DynamoDB table.
- Sanitize and validate all path/query parameters before use.

## Error Handling
- Return consistent JSON error shapes: `{ "error": "<message>" }`.
- Do not leak stack traces or internal details in error responses.
