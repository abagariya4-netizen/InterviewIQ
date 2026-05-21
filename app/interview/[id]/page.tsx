import { getServerSession } from "next-auth/next";
import { authOptions } from "../../api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import prisma from "@/lib/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function InterviewOutputPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/");

  const interview = await prisma.interview.findUnique({
    where: { id: params.id }
  });

  if (!interview) {
    return <div className="p-12 text-center text-xl">Interview not found.</div>;
  }

  const paper = interview.questionPaper as any;

  return (
    <div className="min-h-screen bg-slate-100 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Actions Bar - Hidden on Print */}
        <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm print:hidden">
          <Link href="/dashboard">
            <Button variant="outline">← Back to Dashboard</Button>
          </Link>
          <div className="flex gap-4">
            <Button variant="secondary" onClick={() => {}} className="cursor-not-allowed opacity-50">Edit Questions (V2)</Button>
            <Button onClick={() => { /* In a real app, window.print() is client side, so we use a standard button here with a small trick or we make this component partly client side. Since it's server component, we will rely on browser print for now */ }}>
              Print / Save PDF
            </Button>
          </div>
        </div>

        {/* Paper Content - Optimized for Print */}
        <div className="bg-white p-12 rounded-lg shadow-xl print:shadow-none print:p-0">
          {/* Header */}
          <div className="border-b-4 border-primary pb-6 mb-8 flex justify-between items-end">
            <div>
              <h1 className="text-4xl font-bold text-primary mb-2">InterviewIQ <span className="font-light text-2xl text-slate-500">| The Sleep Company</span></h1>
              <h2 className="text-2xl font-semibold mt-4">{paper.candidateName}</h2>
              <p className="text-lg text-slate-600">Role: {paper.role}</p>
            </div>
            <div className="text-right text-sm font-medium text-slate-500 space-y-1">
              <p>Date: {new Date(interview.date).toLocaleDateString()}</p>
              <p>Total Duration: {paper.totalDurationMinutes} mins</p>
              {paper.usedCalibrationAnchor && (
                <p className="text-emerald-600 bg-emerald-50 px-2 py-1 rounded inline-block mt-2">✓ Calibrated to Anchor</p>
              )}
            </div>
          </div>

          {/* Alerts & Notes */}
          <div className="space-y-4 mb-8">
            {paper.experienceMatchFlag && (
              <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r text-amber-900">
                <strong>Experience Mismatch Flag:</strong> {paper.experienceMatchFlag}
              </div>
            )}
            
            {paper.interviewerNotes && (
              <div className="bg-slate-50 border border-slate-200 p-4 rounded text-sm text-slate-700">
                <strong>Interviewer Notes:</strong> {paper.interviewerNotes}
              </div>
            )}

            {paper.redFlagProbes && paper.redFlagProbes.length > 0 && (
              <div className="bg-red-50 border border-red-200 p-4 rounded">
                <strong className="text-red-700 block mb-2">Red Flag Probes (Explore neutrally):</strong>
                <ul className="list-disc pl-5 text-red-900 text-sm space-y-1">
                  {paper.redFlagProbes.map((probe: string, idx: number) => (
                    <li key={idx}>{probe}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Sections */}
          <div className="space-y-12">
            {paper.sections?.map((section: any, sIdx: number) => (
              <div key={sIdx} className="break-inside-avoid">
                <div className="flex justify-between items-center bg-primary/5 p-3 rounded-t-lg border-b-2 border-primary/20 mb-6">
                  <h3 className="text-xl font-bold text-primary">{section.name}</h3>
                  <span className="font-mono bg-white px-3 py-1 rounded shadow-sm text-sm text-primary">{section.allocatedMinutes} mins</span>
                </div>
                
                <div className="space-y-8 pl-4">
                  {section.questions.map((q: any, qIdx: number) => (
                    <div key={qIdx} className="space-y-4 pb-6 border-b border-dashed last:border-0 break-inside-avoid">
                      <div className="flex gap-4">
                        <span className="text-lg font-bold text-slate-400">Q{qIdx + 1}.</span>
                        <div className="flex-1">
                          <p className="text-lg font-medium text-slate-900 mb-3">{q.questionText}</p>
                          
                          {/* Follow ups */}
                          <div className="mb-4">
                            <p className="text-sm font-semibold text-slate-500 mb-1">Probing Follow-ups:</p>
                            <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                              {q.followUps.map((fu: string, fIdx: number) => (
                                <li key={fIdx}>{fu}</li>
                              ))}
                            </ul>
                          </div>

                          {/* Rubric */}
                          <div className="bg-slate-50 rounded border p-4">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Evaluation Rubric (STAR)</p>
                            <div className="grid grid-cols-3 gap-4 text-sm">
                              <div className="space-y-1">
                                <span className="text-emerald-700 font-bold bg-emerald-100 px-2 py-0.5 rounded text-xs">Strong (8-10)</span>
                                <p className="text-slate-600 leading-snug">{q.rubric.strong}</p>
                              </div>
                              <div className="space-y-1">
                                <span className="text-amber-700 font-bold bg-amber-100 px-2 py-0.5 rounded text-xs">Average (5-7)</span>
                                <p className="text-slate-600 leading-snug">{q.rubric.average}</p>
                              </div>
                              <div className="space-y-1">
                                <span className="text-red-700 font-bold bg-red-100 px-2 py-0.5 rounded text-xs">Weak (1-4)</span>
                                <p className="text-slate-600 leading-snug">{q.rubric.weak}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        {/* Score Box */}
                        <div className="w-24">
                          <div className="border-2 border-slate-300 rounded-lg h-24 flex flex-col items-center justify-center bg-slate-50">
                            <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Score</span>
                            <div className="border-b-2 border-slate-300 w-12 mt-4"></div>
                            <span className="text-xs text-slate-400 mt-1">/ 10</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center text-sm text-slate-400 border-t pt-8 print:block">
            Generated by InterviewIQ for The Sleep Company. Strictly confidential.
          </div>
        </div>
      </div>
      
      {/* Client script for printing */}
      <script dangerouslySetInnerHTML={{
        __html: `
          const printBtns = document.querySelectorAll('button');
          printBtns.forEach(b => {
            if(b.textContent.includes('Print')) {
              b.addEventListener('click', () => window.print());
            }
          });
        `
      }} />
    </div>
  );
}
