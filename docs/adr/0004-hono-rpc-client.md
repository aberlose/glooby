# Hono RPC client instead of OpenAPI code generation

The mobile app calls the API through Hono's RPC client, whose types are inferred from the API code, rather
than through a client generated from the OpenAPI spec. There is no generation step to forget, and an API
change breaks the mobile type check immediately. The OpenAPI spec is still generated, for documentation.

## Consequences

`apps/mobile` imports the API's `AppType` with `import type` only; dependency-cruiser forbids any runtime
import between apps.
