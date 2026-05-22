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
    const { scores } = body; // Map of question identifiers to scores, e.g. {"q1": 8, "q2": 6}

    if (!scores) {
      return NextResponse.json({ error: 'Missing scores data' }, { status: 400 });
    }

    // Fetch the interview
    const interview = await prisma.interview.findUnique({
      where: { id: params.id }
    });

    if (!interview) {
      return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
    }

    // Determine total number of questions from questionPaper
    let totalQuestions = 0;
    try {
      const paper = JSON.parse(interview.questionPaper);
      if (paper.sections && Array.isArray(paper.sections)) {
        paper.sections.forEach((section: any) => {
          if (section.questions && Array.isArray(section.questions)) {
            totalQuestions += section.questions.length;
          }
        });
      }
    } catch (e) {
      console.error("Error parsing question paper for question count:", e);
    }

    if (totalQuestions === 0) {
      // Fallback
      totalQuestions = 6;
    }

    // Calculate score aggregates
    const scoreValues = Object.values(scores).map(v => Number(v)).filter(v => !isNaN(v));
    const totalScore = scoreValues.reduce((sum, v) => sum + v, 0);
    const maxScore = 60; // always 60 since we always generate exactly 6 questions

    // Count how many questions were actually scored
    const scoredCount = scoreValues.length;

    // Determine scoring status
    const scoringStatus = scoredCount >= totalQuestions ? "COMPLETED" : "IN_PROGRESS";

    // Update interview in database
    const updatedInterview = await prisma.interview.update({
      where: { id: params.id },
      data: {
        scores: JSON.stringify(scores),
        totalScore,
        maxScore,
        scoringStatus,
      }
    });

    return NextResponse.json({ success: true, data: updatedInterview });
  } catch (error: any) {
    console.error("POST Scores Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
