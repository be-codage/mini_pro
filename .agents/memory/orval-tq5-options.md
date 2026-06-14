---
name: Orval TQ v5 query options
description: How to pass conditional query options to Orval-generated hooks in TanStack Query v5
---

In TanStack Query v5, `UseQueryOptions` requires `queryKey` as a non-optional field. Orval-generated hooks in this project use `UseQueryOptions` directly (not `Partial<>`), so passing partial options like `{ enabled: boolean, retry: false }` causes TS2741.

**Why:** TQ v5 made `queryKey` required in `UseQueryOptions` to improve type safety. Orval's generated wrapper doesn't use `Partial<>` for the inner `query` option.

**How to apply:** Cast the inner options object with `as any`:
```typescript
useGetCurrentUser({ query: { enabled: !!token, retry: false } as any })
useListMessages(params, { query: { enabled: !!id } as any })
```
