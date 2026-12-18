import { NextRequest, NextResponse } from "next/server";
import { fulfillPaidOrder, getBaseUrl } from "@/lib/stripe";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderId = searchParams.get("orderId");
  const plate = searchParams.get("plate");
  const baseUrl = getBaseUrl(req.url);

  if (!orderId) {
    return NextResponse.redirect(`${baseUrl}/planos`);
  }

  await fulfillPaidOrder({ orderId, paymentMethod: "pix" });

  if (plate) {
    return NextResponse.redirect(
      `${baseUrl}/consultar?placa=${encodeURIComponent(plate)}&checkout=success&orderId=${encodeURIComponent(orderId)}`
    );
  }
  return NextResponse.redirect(`${baseUrl}/minha-conta?checkout=success&orderId=${encodeURIComponent(orderId)}`);
}
