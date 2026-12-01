# No CORS middleware

The API sends no CORS headers, so browsers get no cross-origin access to it. This is the strictest form
of the spec's "strict CORS": the only client is the mobile app, which is not subject to CORS, and an
allow-list with no browser origin to put in it would be dead configuration. When a browser client
exists, `hono/cors` is added with an explicit allow-list of its origins.
