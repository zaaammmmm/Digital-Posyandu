import { NextResponse } from "next/server";
export async function POST() {
  const response = NextResponse.redirect(new URL("/masuk", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"));
  response.cookies.set("__session", "", { httpOnly: true, path: "/", maxAge: 0 });
  response.cookies.set("active_posyandu", "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
