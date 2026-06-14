---
name: SENTINEL auth setup
description: How JWT auth works and the seed-password pitfall
---

JWT token is stored in `localStorage` under key `defense_token`. On app boot, `setAuthTokenGetter` from `@workspace/api-client-react` is called in `use-auth.ts` to inject the token as `Authorization: Bearer` on every API call.

**Why:** The API uses `requireAuth` middleware that verifies the JWT. Without the getter, all authenticated endpoints return 401.

**Seed password pitfall:** Hardcoded bcrypt hashes in SQL seed scripts will not match the actual password unless the hash was generated with the same cost factor at runtime. Always generate hashes via `node -e "require('bcryptjs').hash('password123', 10).then(console.log)"` from the api-server package directory and then UPDATE the DB rows.

**How to apply:** If seeded users can't log in, re-hash the password and run: `UPDATE users SET password_hash = '<new_hash>' WHERE email IN (...)`
