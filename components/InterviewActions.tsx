"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export function InterviewActions() {
  return (
    <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm print:hidden">
      <Link href="/dashboard">
        <Button variant="outline">← Back to Dashboard</Button>
      </Link>
      <div className="flex gap-4">
        <Button variant="secondary" onClick={() => {}} className="cursor-not-allowed opacity-50">Edit Questions (V2)</Button>
        <Button onClick={() => window.print()}>
          Print / Save PDF
        </Button>
      </div>
    </div>
  );
}
