import type { Request, Response, NextFunction } from "express";
import { jwtVerify } from "jose";
import { pool } from "./db.js";

export type ShopRequest = Request & { shop?: string };

export async function requireShopSession(req: ShopRequest, res: Response, next: NextFunction) {
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Shopify session token required" });
    const secret = new TextEncoder().encode(process.env.SHOPIFY_API_SECRET || "");
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
      audience: process.env.SHOPIFY_API_KEY
    });
    const dest = String(payload.dest || "");
    const shop = new URL(dest).hostname;
    if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/.test(shop)) {
      return res.status(401).json({ error: "Invalid Shopify shop" });
    }
    const installed = await pool.query("select shop from shops where shop=$1", [shop]);
    if (!installed.rowCount) return res.status(403).json({ error: "Shop not installed" });
    req.shop = shop;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired Shopify session token" });
  }
}
