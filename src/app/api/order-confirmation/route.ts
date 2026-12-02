import { NextResponse } from "next/server";
import type { Order } from "@/lib/types";

/**
 * Mock order-confirmation email.
 * In production, send with Resend / SendGrid / SES here using a server-side API key.
 */
export async function POST(req: Request) {
  let order: Order;
  try {
    order = (await req.json()) as Order;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!order?.id || !order?.email || !Array.isArray(order.items)) {
    return NextResponse.json({ error: "Invalid order" }, { status: 400 });
  }
  const lines = order.items.map((i) => `  • ${i.title} × ${i.qty} — ₹${i.price * i.qty}`).join("\n");
  const text = `To: ${order.email}
Subject: Your Tales by Anju order ${order.id} is confirmed

Hi ${order.address?.name ?? "reader"},

Thank you for your order! Here's what's on its way:
${lines}

Total: ₹${order.total}
Delivery: ${order.shippingMethod}

With love from our shelves,
Tales by Anju`;
  console.log("\n📧 [mock email]\n" + text + "\n");
  return NextResponse.json({ ok: true, preview: text });
}
