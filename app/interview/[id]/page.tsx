import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/db";
import { ScoringInterface } from "@/components/ScoringInterface";

export default async function InterviewOutputPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/");

  const interview = await prisma.interview.findUnique({
    where: { id: params.id }
  });

  if (!interview) {
    return <div className="p-12 text-center text-xl font-semibold">Interview not found.</div>;
  }

  const paper = JSON.parse(interview.questionPaper) as any;

  return (
    <ScoringInterface interview={interview} parsedPaper={paper} />
  );
}

