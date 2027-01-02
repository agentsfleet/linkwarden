# Readiness Fix Log

One-line entries referencing the GitHub issue (`#<number>`) for changes to `packages/lib/formatStats.ts`.

- Restored the `!hasOptimisticLink(links)` guard in `anyPreservationPending` so an optimistic (negative-id) row no longer triggers refetch polling and the new link no longer flashes out and back in (#166).
