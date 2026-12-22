import crypto from "node:crypto";
import { pool } from "./db.js";

const apiKey = process.env.SHOPIFY_API_KEY || "";
const apiSecret = process.env.SHOPIFY_API_SECRET || "";
const appUrl = process.env.APP_URL || "";
const scopes = process.env.SHOPIFY_SCOPES || "read_products,read_orders,read_inventory";

export function validShop(shop: string) {
  return /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/.test(shop);
}

export function verifyHmac(query: Record<string, string>) {
  const { hmac, ...rest } = query;
  if (!hmac || !apiSecret) return false;
  const message = Object.keys(rest).sort().map(k => `${k}=${rest[k]}`).join("&");
  const digest = crypto.createHmac("sha256", apiSecret).update(message).digest("hex");
  const a = Buffer.from(digest, "utf8"), b = Buffer.from(hmac, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function installUrl(shop: string, state: string) {
  const redirect = `${appUrl}/auth/callback`;
  const params = new URLSearchParams({
    client_id: apiKey, scope: scopes, redirect_uri: redirect, state,
    'grant_options[]': 'per-user'
  });
  return `https://${shop}/admin/oauth/authorize?${params.toString()}`;
}

export async function exchangeCode(shop: string, code: string) {
  const response = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: apiKey, client_secret: apiSecret, code })
  });
  if (!response.ok) throw new Error(`Shopify token exchange failed (${response.status})`);
  const data = await response.json() as { access_token: string; scope: string };
  await pool.query(
    `insert into shops(shop, access_token, scopes) values($1,$2,$3)
     on conflict(shop) do update set access_token=excluded.access_token, scopes=excluded.scopes, installed_at=now()`,
    [shop, data.access_token, data.scope]
  );
  return data.scope;
}

export async function shopifyGraphql(shop: string, query: string, variables: Record<string, unknown> = {}) {
  const result = await pool.query("select access_token from shops where shop=$1", [shop]);
  if (!result.rowCount) throw new Error("Shop is not installed. Reinstall the app from Shopify Admin.");
  const response = await fetch(`https://${shop}/admin/api/2025-01/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": result.rows[0].access_token
    },
    body: JSON.stringify({ query, variables })
  });
  const body = await response.json() as any;
  if (!response.ok || body.errors) throw new Error(JSON.stringify(body.errors || body));
  return body.data;
}
