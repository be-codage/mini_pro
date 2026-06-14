---
name: Incident trends query
description: How to correctly count per-day incidents and alerts without cross-join overcounting
---

Joining two independent tables (incidents, alerts) to a date-series in a single LEFT JOIN causes a cross-product: if there are N incidents and M alerts on a given day, the GROUP BY+SUM produces N×M counts.

**Why:** SQL cross-joins between unrelated tables multiply row counts before aggregation.

**How to apply:** Use correlated subqueries instead:
```sql
SELECT
  to_char(d::date, 'YYYY-MM-DD') as date,
  COALESCE((SELECT COUNT(*)::int FROM incidents i WHERE i.created_at::date = d::date), 0) as incidents,
  COALESCE((SELECT COUNT(*)::int FROM alerts a WHERE a.created_at::date = d::date), 0) as alerts
FROM generate_series(NOW() - INTERVAL '6 days', NOW(), '1 day'::interval) AS d
ORDER BY d
```
