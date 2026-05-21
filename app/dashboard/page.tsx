import { getServerSession } from "next-auth/next";
import { authOptions } from "../api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import prisma from "@/lib/db";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  
  if (!session) {
    redirect("/");
  }

  const interviews = await prisma.interview.findMany({
    orderBy: { date: 'desc' }
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-xl font-bold text-primary">InterviewIQ <span className="font-light text-muted-foreground">| The Sleep Company</span></h1>
          <div className="flex gap-4 items-center">
            <span className="text-sm font-medium">{session.user?.email}</span>
            <Link href="/api/auth/signout">
              <Button variant="outline" size="sm">Sign Out</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-3xl font-semibold">Dashboard</h2>
          <div className="flex gap-4">
            <Link href="/calibration">
              <Button variant="secondary">Calibration View</Button>
            </Link>
            <Link href="/interview/new">
              <Button>+ New Interview</Button>
            </Link>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Past Interviews</CardTitle>
          </CardHeader>
          <CardContent>
            {interviews.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <p>No interviews generated yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
                    <tr>
                      <th className="px-6 py-3 rounded-tl-lg">Candidate</th>
                      <th className="px-6 py-3">Role</th>
                      <th className="px-6 py-3">Date</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right rounded-tr-lg">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {interviews.map((interview) => (
                      <tr key={interview.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                        <td className="px-6 py-4 font-medium">{interview.candidateName}</td>
                        <td className="px-6 py-4">
                          <span className="bg-primary/10 text-primary px-2 py-1 rounded-full text-xs">
                            {interview.role}
                          </span>
                        </td>
                        <td className="px-6 py-4">{new Date(interview.date).toLocaleDateString()}</td>
                        <td className="px-6 py-4">
                          <span className="text-emerald-600 bg-emerald-50 px-2 py-1 rounded text-xs border border-emerald-200">
                            {interview.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Link href={`/interview/${interview.id}`}>
                            <Button variant="outline" size="sm">View / Download</Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
