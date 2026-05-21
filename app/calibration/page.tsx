import { getServerSession } from "next-auth/next";
import { authOptions } from "../api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import prisma from "@/lib/db";

export default async function CalibrationPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/");

  // Fetch all interviews grouped by role
  const interviews = await prisma.interview.findMany({
    orderBy: { date: 'asc' }
  });

  const groupedByRole = interviews.reduce((acc, curr) => {
    if (!acc[curr.role]) acc[curr.role] = [];
    acc[curr.role].push(curr);
    return acc;
  }, {} as Record<string, typeof interviews>);

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-primary">Calibration View</h1>
            <p className="text-slate-500 mt-1">Ensure hiring bars remain consistent across multiple candidates for the same role.</p>
          </div>
          <Link href="/dashboard">
            <Button variant="outline">← Dashboard</Button>
          </Link>
        </div>

        {Object.keys(groupedByRole).length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-white rounded-lg border">
            No calibration data available yet. Generate some interviews first.
          </div>
        ) : (
          <div className="space-y-8">
            {Object.entries(groupedByRole).map(([role, list]) => {
              const anchor = list.find(i => i.isCalibrationAnchor) || list[0];
              const others = list.filter(i => i.id !== anchor.id);

              return (
                <div key={role} className="bg-white rounded-xl shadow-sm border p-6">
                  <div className="flex justify-between items-center border-b pb-4 mb-6">
                    <h2 className="text-2xl font-bold">{role}</h2>
                    <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-sm font-medium">
                      {list.length} Candidate{list.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Anchor */}
                    <div className="md:col-span-1 bg-primary/5 border-2 border-primary/20 rounded-lg p-5">
                      <div className="flex justify-between items-center mb-4">
                        <span className="bg-primary text-white text-xs font-bold uppercase tracking-wider px-2 py-1 rounded">Calibration Anchor</span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{anchor.candidateName}</h3>
                      <p className="text-sm text-slate-500 mb-4">{new Date(anchor.date).toLocaleDateString()}</p>
                      
                      <div className="space-y-2 text-sm text-slate-700">
                        <p><strong>Difficulty:</strong> {anchor.difficulty}</p>
                        <p><strong>Duration:</strong> {anchor.duration} mins</p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-primary/10">
                        <Link href={`/interview/${anchor.id}`}>
                          <Button variant="outline" className="w-full">View Full Paper</Button>
                        </Link>
                      </div>
                    </div>

                    {/* Others */}
                    <div className="md:col-span-2 space-y-4">
                      <h4 className="font-semibold text-slate-700 mb-2">Compared Candidates</h4>
                      {others.length === 0 ? (
                        <p className="text-sm text-slate-500 italic bg-slate-50 p-4 rounded border">No subsequent candidates yet.</p>
                      ) : (
                        <div className="grid grid-cols-2 gap-4">
                          {others.map(cand => (
                            <div key={cand.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                              <h3 className="font-bold text-slate-900">{cand.candidateName}</h3>
                              <p className="text-xs text-slate-500 mb-3">{new Date(cand.date).toLocaleDateString()}</p>
                              <Link href={`/interview/${cand.id}`}>
                                <Button variant="secondary" size="sm" className="w-full">Compare with Anchor</Button>
                              </Link>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
