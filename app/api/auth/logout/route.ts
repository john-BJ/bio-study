import { NextRequest } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function POST(req: NextRequest) {
  clearSessionCookie();
  return Response.redirect(new URL("/login", req.url), 303);
}
