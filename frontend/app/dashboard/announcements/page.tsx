import { getServerAuthSession } from "@/auth"
import AnnouncementsClient from "@/components/dashboard/announcements-client"
import { getLivePrediction } from "@/lib/handa-api"

export const dynamic = "force-dynamic"

export default async function AnnouncementsPage() {
  const [session, live] = await Promise.all([getServerAuthSession(), getLivePrediction()])
  return <AnnouncementsClient live={live} canPublish={session?.user?.role === "ADMIN"} />
}
