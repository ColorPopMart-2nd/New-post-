# Neural Core — ColorPopMart Command Center

Version 1.2.0 · Mobile-friendly static Progressive Web App

## Included in this build
- Futuristic Boss AI executive hub with a visual network of seven departments
- Command Center, Departments, Task Queue, Approval Queue, Revenue Ledger, and Settings views
- Local task creation, priorities, status updates, duplicate-active-task guard, and deletion
- Local approval decisions with clear wording that approval records do not execute external actions
- JSON backup export and local data clearing
- Responsive navigation and installable PWA shell
- Warning when browser storage is unavailable

## Data and integration status
This is a **local planning workspace**. Tasks and approval records are stored in the current browser on the current device. They do not sync across devices.

Not connected in this build:
- Shopify OAuth or Admin API
- AI provider, agent runtime, or autonomous execution
- Cloud database or owner authentication
- Live publishing, customer messaging, spending, purchases, or refunds
- Verified financial transactions

The dashboard intentionally does not invent products, orders, customers, inventory, revenue, expenses, or profit. A locally recorded approval is not permission granted to any external system and does not trigger an external action.

## Run locally
Serve this directory from `localhost` or an HTTPS host. Open `index.html` for a basic preview. Service-worker and installable PWA features require `localhost` or HTTPS.

## Production requirements
1. Implement a server-side Shopify OAuth flow with least-privilege scopes.
2. Store Shopify tokens only on a trusted server, never in browser JavaScript.
3. Add owner authentication and server-side authorization.
4. Add a cloud database with row-level access controls, audit history, and backups.
5. Add an AI task runner only after verifying provider credentials, model access, and real saved outputs.
6. Require explicit owner approval before publishing, spending, messaging, purchases, refunds, or other external commitments.
7. Verify OAuth callbacks, webhook signatures, privacy requirements, and mobile installation.

Never commit API keys, passwords, access tokens, or other secrets to this repository.
