/**
 * Secret type template — copy this file to frontend/secrets/<type>.js
 * and replace TYPE_NAME and SENSITIVE_FIELDS.
 *
 * The AES key is always passed in and never stored.
 */

const TYPE_NAME = 'example'; // replace with your type slug

/** Fields that must be encrypted before leaving the client. */
const SENSITIVE_FIELDS = ['secret']; // replace with actual sensitive field names

/**
 * Encrypt sensitive fields and return a payload safe to POST to the API.
 * @param {Object} fields - Plaintext fields from the UI form.
 * @param {CryptoKey} aesKey - Derived AES key (memory only, never stored).
 * @returns {Promise<{type: string, encryptedData: string, metadata: Object}>}
 */
export async function encrypt(fields, aesKey) {
  const sensitive = Object.fromEntries(
    SENSITIVE_FIELDS.map((k) => [k, fields[k]])
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(sensitive));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);

  const encryptedData = btoa(
    String.fromCharCode(...iv) + String.fromCharCode(...new Uint8Array(ciphertext))
  );

  const metadata = Object.fromEntries(
    Object.entries(fields).filter(([k]) => !SENSITIVE_FIELDS.includes(k))
  );

  return { type: TYPE_NAME, encryptedData, metadata };
}

/**
 * Decrypt an encrypted blob returned from the API.
 * @param {string} encryptedData - Base64-encoded IV + ciphertext.
 * @param {CryptoKey} aesKey - Derived AES key (memory only, never stored).
 * @returns {Promise<Object>} Plaintext sensitive fields.
 */
export async function decrypt(encryptedData, aesKey) {
  const bytes = Uint8Array.from(atob(encryptedData), (c) => c.charCodeAt(0));
  const iv = bytes.slice(0, 12);
  const ciphertext = bytes.slice(12);
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, ciphertext);
  return JSON.parse(new TextDecoder().decode(plaintext));
}

/**
 * Validate fields before encryption.
 * @param {Object} fields
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validate(fields) {
  const errors = [];
  for (const key of SENSITIVE_FIELDS) {
    if (!fields[key] || fields[key].trim() === '') {
      errors.push(`${key} is required`);
    }
  }
  return { valid: errors.length === 0, errors };
}
