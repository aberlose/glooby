# Dedicated API instead of a client-to-BaaS architecture

The mobile app talks only to our own API; it never queries the database directly, even though Supabase
would allow it. Recommendations, AI features and secret API keys need server-side code, and a single entry
point keeps business rules in one testable place instead of split between database policies and the client.

## Consequences

Supabase's auto-generated Data API is disabled or locked down. Supabase Auth is the only Supabase service
the app calls directly, to obtain a session token.
