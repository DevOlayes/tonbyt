# D1 migrations

Commit ordered SQL migrations in this directory (for example,
`0001_initial_schema.sql`). Apply them to local development first.

The D1 database binding and ID must be provisioned for the development
environment before running remote migrations or deploying. Never point local
or development commands at production.
