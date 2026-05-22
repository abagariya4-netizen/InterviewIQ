import { NextResponse } from 'next/server';
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from '@/lib/db';

// Helper for backward compatibility migration
async function migrateLegacyInterviews() {
  try {
    const legacyInterviews = await prisma.interview.findMany({
      where: {
        positionId: null,
      },
    });

    if (legacyInterviews.length === 0) return;

    for (const interview of legacyInterviews) {
      const roleName = interview.role || "Unsorted Interviews";
      const normalizedTitle = roleName.trim().toLowerCase();

      // Find if a position exists with the same title
      const allPositions = await prisma.position.findMany();
      let position = allPositions.find(p => p.title.trim().toLowerCase() === normalizedTitle);

      if (!position) {
        // Extract JD from questionPaper if possible, or use a default
        let jdText = "Pre-existing job description from legacy interviews.";
        try {
          const paper = JSON.parse(interview.questionPaper);
          if (paper.jdText) jdText = paper.jdText;
        } catch (e) {
          // ignore
        }

        // Get user ID from email
        let createdById = null;
        if (interview.userId) {
          const dbUser = await prisma.user.findUnique({
            where: { email: interview.userId }
          });
          if (dbUser) {
            createdById = dbUser.id;
          }
        }

        position = await prisma.position.create({
          data: {
            title: roleName,
            jdText: jdText,
            status: "OPEN",
            createdById: createdById,
          }
        });
      }

      // Link interview to position
      await prisma.interview.update({
        where: { id: interview.id },
        data: { positionId: position.id },
      });
    }
  } catch (error) {
    console.error("Migration error:", error);
  }
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Run migration
    await migrateLegacyInterviews();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status'); // 'OPEN', 'CLOSED', 'ALL'

    const whereClause: any = {};
    if (status && status !== 'ALL') {
      whereClause.status = status;
    }

    const positions = await prisma.position.findMany({
      where: whereClause,
      include: {
        interviews: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    // Calculate aggregated statistics
    const processedPositions = positions.map(pos => {
      const candidatesCount = pos.interviews.length;
      
      // Filter interviews that have scores/totalScore
      const scoredInterviews = pos.interviews.filter(i => i.totalScore !== null);
      
      let avgScore = 0;
      let topScore = 0;
      let maxPossibleScore = 0;

      if (scoredInterviews.length > 0) {
        const totalSum = scoredInterviews.reduce((sum, i) => sum + (i.totalScore || 0), 0);
        avgScore = Math.round(totalSum / scoredInterviews.length);
        topScore = Math.max(...scoredInterviews.map(i => i.totalScore || 0));
        // Use maxScore of 60 for consistency
        maxPossibleScore = 60;
      } else {
        // Fallback maxScore calculation
        maxPossibleScore = 60;
      }

      return {
        ...pos,
        candidatesCount,
        avgScore,
        topScore,
        maxPossibleScore,
      };
    });

    return NextResponse.json({ success: true, data: processedPositions });
  } catch (error: any) {
    console.error("GET Positions Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { title, jdText, jdFileName } = body;

    if (!title || !jdText) {
      return NextResponse.json({ error: 'Missing title or jdText' }, { status: 400 });
    }

    // Get user
    const dbUser = await prisma.user.findUnique({
      where: { email: session.user?.email || "" }
    });

    const newPosition = await prisma.position.create({
      data: {
        title,
        jdText,
        jdFileName,
        status: "OPEN",
        createdById: dbUser?.id || null,
      }
    });

    return NextResponse.json({ success: true, data: newPosition });
  } catch (error: any) {
    console.error("POST Position Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
