---
description: "Add a new API endpoint to PWM v2 — Lambda handler, API Gateway route, and DynamoDB access pattern."
argument-hint: "Describe the endpoint (e.g., 'POST /secrets to save an encrypted secret')"
agent: agent
---

Add a new HTTP API endpoint to this PWM v2 project. Follow the conventions in [lambda.instructions.md](../instructions/lambda.instructions.md).

## Endpoint to add
$input (describe the HTTP method, path, and purpose)

## Steps

1. **Lambda handler logic** — Add a route branch in the Lambda handler file.
   - Validate all input fields; return `400` with `{ "error": "<message>" }` for invalid input.
   - Perform the DynamoDB operation (query or write).
   - Return only encrypted blobs or non-sensitive metadata — never plaintext secrets.

2. **DynamoDB access pattern** — Document the new access pattern:
   - Which key(s) are used (partition key `userId`, sort key `secretId`, or a GSI).
   - Whether this is a `GetItem`, `PutItem`, `Query`, or `DeleteItem`.

3. **API Gateway route** — Describe the route configuration to add:
   - Method + path (e.g. `POST /secrets`)
   - Any required IAM or authorizer settings.

4. **Input validation rules** — List every field the endpoint accepts, its type, and whether it's required.

5. **Error responses** — Document the possible error cases and their HTTP status codes.

## Constraints
- No plaintext secret values in DynamoDB attributes — only encrypted blobs.
- Validate input at the Lambda boundary before any DynamoDB call.
- Error responses must use `{ "error": "<message>" }` shape and must not leak stack traces.
- Lambda IAM role must already have permission for the DynamoDB operation being added; flag if a policy update is needed.
