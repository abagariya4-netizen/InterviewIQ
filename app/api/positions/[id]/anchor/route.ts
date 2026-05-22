import { NextResponse } from 'next/server';
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from '@/lib/db';

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { interviewId } = body; // The interview to set as anchor, or null/empty to reset/clear

    // 1. Reset all interviews for this position to not be the anchor
    await prisma.interview.updateMany({
      where: { positionId: params.id },
      data: { isCalibrationAnchor: false }
    });

    // 2. Set the selected interview as the new anchor if specified
    if (interviewId) {
      await prisma.interview.update({
        where: { id: interviewId },
        data: { isCalibrationAnchor: true }
      });
    }

    return NextResponse.json({ success: true, message: "Calibration anchor updated successfully" });
  } catch (error: any) {
    console.error("POST Calibration Anchor Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
