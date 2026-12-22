import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initDb, pool } from "./db.js";
import { exchangeCode, installUrl, validShop, verifyHmac, shopifyGraphql } from "./shopify.js";
import { requireShopSession, type ShopRequest } from "./auth.js";

const app = express();
const port = Number(process.env.PORT || 8787);
const appUrl = process.env.APP_URL || "";
const here = path.dirname(fileURLToPath(import.meta.url));

app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: false,
  frameguard: false
}));
app.use((req, res, next) => {
  // Shopify embedded apps must be frameable by Shopify Admin only.
  res.setHeader("Content-Security-Policy", "frame-ancestors https://*.myshopify.com https://admin.shopify.com;");
  next();
});
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 90 }));
app.use(express.static(path.resolve(here, "../public")));

app.get("/health", (_req, res) => res.json({ ok: true, app: "NEXUS AI Super Admin" }));

app.get("/auth", (req, res) => {
  const shop = String(req.query.shop || "");
  if (!validShop(shop)) return res.status(400).send("A valid *.myshopify.com shop is required.");
  const state = crypto.randomBytes(24).toString("hex");
  res.cookie("nexus_oauth_state", state, {
    httpOnly: true, secure: true, sameSite: "none", maxAge: 5 * 60 * 1000
  });
  res.redirect(installUrl(shop, state));
});

app.get("/auth/callback", async (req, res) => {
  try {
    const query = Object.fromEntries(Object.entries(req.query).map(([k,v]) => [k, String(v)]));
    const shop = query.shop || "";
    if (!validShop(shop) || !verifyHmac(query)) return res.status(400).send("Invalid Shopify OAuth callback.");
    const cookieHeader = req.headers.cookie || "";
    const stateCookie = cookieHeader.split(";").map((part: string) => part.trim())
      .find((part: string) => part.startsWith("nexus_oauth_state="));
    const cookieState = stateCookie?.slice("nexus_oauth_state=".length);
    if (!query.state || !cookieState || cookieState !== query.state) {
      return res.status(400).send("OAuth state validation failed. Start installation again from Shopify Admin.");
    }
    res.clearCookie("nexus_oauth_state");
    const scopes = await exchangeCode(shop, query.code || "");
    await pool.query(
      "insert into audit_log(shop,actor,action,details) values($1,$2,$3,$4)",
      [shop, "SHOPIFY_OAUTH", "APP_INSTALLED", { scopes }]
    );
    res.redirect(`${appUrl}/?shop=${encodeURIComponent(shop)}`);
  } catch (error) {
    console.error("OAuth callback failed", error);
    res.status(500).send("Shopify installation failed. Check Render logs and try again.");
  }
});

app.get("/api/state", requireShopSession, async (req: ShopRequest, res) => {
  const shop = req.shop!;
  const [agents, approvals, audit, shopInfo] = await Promise.all([
    pool.query("select id,name,role,status,created_at from agents where shop=$1 order by id", [shop]),
    pool.query("select id,title,action_type,risk,status,created_at from approvals where shop=$1 and status='pending' order by created_at desc", [shop]),
    pool.query("select id,actor,action,details,created_at from audit_log where shop=$1 order by created_at desc limit 20", [shop]),
    shopifyGraphql(shop, "{ shop { name myshopifyDomain currencyCode } }")
  ]);
  res.json({ shop: shopInfo.shop, agents: agents.rows, approvals: approvals.rows, audit: audit.rows });
});

app.get("/api/store/overview", requireShopSession, async (req: ShopRequest, res) => {
  const data = await shopifyGraphql(req.shop!, `query {
    shop { name currencyCode }
    products(first: 8, reverse: true) { edges { node { id title status totalInventory } } }
    orders(first: 8, reverse: true) { edges { node { id name createdAt displayFinancialStatus totalPriceSet { shopMoney { amount currencyCode } } } } }
  }`);
  res.json(data);
});

app.post("/api/agents/seed", requireShopSession, async (req: ShopRequest, res) => {
  const shop = req.shop!;
  const departments = [
    ["Store Operations","Catalog, order and inventory monitoring"],
    ["Pricing Intelligence","Margin analysis and price recommendations"],
    ["Growth & SEO","Store content and organic growth analysis"],
    ["Finance & Analytics","Sales, cost and performance reporting"],
    ["QA & Security","Integration health, policy and audit checks"],
    ["Fleet Commander","Task routing, verification and approvals"],
    ["Product Studio","Product creative briefs and campaign assets"],
    ["Customer Experience","Support workflow triage and response drafts"],
    ["Market Intelligence","Competitor and trend research"]
  ];
  for (const [name, role] of departments) {
    await pool.query(
      "insert into agents(shop,name,role,status) select $1,$2,$3,'paused' where not exists(select 1 from agents where shop=$1 and name=$2)",
      [shop, name, role]
    );
  }
  await pool.query("insert into audit_log(shop,actor,action,details) values($1,'OWNER','FLEET_SEEDED',$2)", [shop, { count: departments.length }]);
  res.json({ ok: true, message: "Nine departments created in paused state. Activate only after reviewing permissions." });
});

app.post("/api/command", requireShopSession, async (req: ShopRequest, res) => {
  const message = String(req.body?.message || "").trim();
  if (!message || message.length > 4000) return res.status(400).json({ error: "Enter a command up to 4,000 characters." });
  if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: "AI is not configured yet. Add OPENAI_API_KEY in Render environment variables." });
  // The command console is intentionally read-only until an owner-approved action executor is configured.
  res.json({ reply: "Command received. The safe command executor is not enabled yet; no store changes were made.", accepted: true });
});

app.post("/api/approvals/:id/decision", requireShopSession, async (req: ShopRequest, res) => {
  const decision = req.body?.decision;
  if (!["approved", "rejected"].includes(decision)) return res.status(400).json({ error: "Decision must be approved or rejected." });
  const result = await pool.query(
    "update approvals set status=$1, decided_at=now() where id=$2 and shop=$3 and status='pending' returning id,title",
    [decision, req.params.id, req.shop]
  );
  if (!result.rowCount) return res.status(409).json({ error: "Approval not found or already processed." });
  await pool.query("insert into audit_log(shop,actor,action,details) values($1,'OWNER',$2,$3)",
    [req.shop, `APPROVAL_${decision.toUpperCase()}`, result.rows[0]]);
  res.json({ ok: true, decision });
});

app.listen(port, async () => {
  await initDb();
  console.log(`NEXUS AI listening on ${port}; app URL: ${appUrl}`);
});
