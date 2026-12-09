import { getServerAuthSession } from "@/auth"
import { getAnnouncements, HandaApiError, publishAnnouncement } from "@/lib/handa-api"
import { NextResponse } from "next/server"

export async function GET() {
  const session = await getServerAuthSession()
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  return NextResponse.json(await getAnnouncements())
}

export async function POST(request: Request) {
  const session = await getServerAuthSession()
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const body = await request.json()

  try {
    // The publisher is always the signed-in admin, never a client-supplied name.
    const announcement = await publishAnnouncement({ ...body, publishedBy: session.user.email ?? undefined })
    return NextResponse.json(announcement)
  } catch (error) {
    // 422: the backend refused the decision (e.g. an override with no reason).
    if (error instanceof HandaApiError && error.status === 422 && error.detail) {
      return NextResponse.json({ error: error.detail }, { status: 422 })
    }
    return NextResponse.json({ error: `Failed to publish announcement: ${error}` }, { status: 502 })
  }
}
