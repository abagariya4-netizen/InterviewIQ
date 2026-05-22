import { NextResponse } from 'next/server';
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from '@/lib/db';

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const position = await prisma.position.findUnique({
      where: { id: params.id },
      include: {
        interviews: {
          orderBy: {
            totalScore: 'desc',
          }
        }
      }
    });

    if (!position) {
      return NextResponse.json({ error: 'Position not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: position });
  } catch (error: any) {
    console.error("GET Position Detail Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { status } = body; // "OPEN" or "CLOSED"

    if (status !== 'OPEN' && status !== 'CLOSED') {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const closedAt = status === 'CLOSED' ? new Date() : null;

    const updatedPosition = await prisma.position.update({
      where: { id: params.id },
      data: {
        status,
        closedAt,
      }
    });

    return NextResponse.json({ success: true, data: updatedPosition });
  } catch (error: any) {
    console.error("PATCH Position Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const cascade = searchParams.get('cascade') === 'true';

    // If cascade is true, delete the interviews first or rely on cascading
    if (cascade) {
      await prisma.interview.deleteMany({
        where: { positionId: params.id }
      });
    }

    const deletedPosition = await prisma.position.delete({
      where: { id: params.id }
    });

    return NextResponse.json({ success: true, data: deletedPosition });
  } catch (error: any) {
    console.error("DELETE Position Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
