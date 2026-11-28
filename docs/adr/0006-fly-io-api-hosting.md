# Fly.io for API hosting

The API runs as a Docker image on Fly.io in the Paris region, next to the Supabase database. Fly.io has no
fixed monthly fee, lets the staging app stop when idle, and deploys an existing image, which matches
promoting the exact staging artifact to production. Railway was the alternative: simpler dashboard, but a
fixed fee and no idle stop.
