"use client"

import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import LabelClient from "@/components/dashboard/label-client"
import type { TodayOutcome } from "@/lib/today-outcome"

export default function LabelModal({ outcome }: { outcome: TodayOutcome }) {
  const router = useRouter()

  return (
    <Dialog open onOpenChange={(open) => !open && router.back()}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record Outcome</DialogTitle>
          <DialogDescription>
            Record what actually happened today as training data for the model.
          </DialogDescription>
        </DialogHeader>
        <LabelClient outcome={outcome} />
      </DialogContent>
    </Dialog>
  )
}
