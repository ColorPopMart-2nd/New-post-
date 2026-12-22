# NEXUS AI — Shopify Super Admin (Render edition)

Standalone replacement for the Floot build. This project is designed to run as an embedded Shopify app on Render.

## Included
- Shopify OAuth install flow and encrypted-in-transit token storage in Render Postgres.
- Shopify session-token verification for embedded API requests.
- Read-only Shopify overview (shop, recent products, recent orders).
- Nine specialist departments created paused by default.
- Approval and audit data model.
- Separate Render worker process for durable background-job infrastructure.
- Mobile-first dark command-center UI.

## Important current limitations
- The AI command endpoint is deliberately read-only and does not execute store mutations.
- The worker is a safe foundation only; it does not yet execute business tasks.
- Higgsfield is not connected by this code. Add an authorized Higgsfield API integration separately; do not paste credentials into source files.
- Approval UI is intentionally disabled until each action type has a reviewed, tested executor.
- The Shopify scopes are limited to products, orders and inventory. Add only scopes needed for a specific feature.

## Deploy
1. Create a private GitHub repository and upload this folder's contents.
2. In Render, create a Blueprint from the repository using `render.yaml`.
3. Review the Blueprint plan. Apply it only after reviewing the service and database costs.
4. Set `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `APP_URL`, and `OPENAI_API_KEY` in the Render service environment.
5. Set `APP_URL` to the deployed Render URL, then update `shopify.app.toml` and the Shopify Partner app URL / redirect URL to match.
6. Deploy and install the app from Shopify Admin.

## Secrets
Never commit `.env`, Shopify API secrets, OpenAI keys, database credentials, or access tokens. Use Render Environment settings.
