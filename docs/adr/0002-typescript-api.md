# TypeScript for the API

The API is written in TypeScript (Hono on Node) rather than Kotlin/Spring, which the owner knows better. One
language across app and API lets both share the contract package and lets type errors cross the boundary;
the JVM would also cost more to host at our scale.
