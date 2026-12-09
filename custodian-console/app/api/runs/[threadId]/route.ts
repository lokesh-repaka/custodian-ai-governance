import { NextResponse } from "next/server";
import { BACKEND_URL } from "@/lib/config";

export async function GET(
  _req: Request,
  context: { params: Promise<{ threadId: string }> }
) {
  const { threadId } = await context.params;
  const res = await fetch(`${BACKEND_URL}/runs/${encodeURIComponent(threadId)}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    return NextResponse.json({ error: await res.text() }, { status: res.status });
  }
  return NextResponse.json(await res.json());
}
