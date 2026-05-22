"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Interview {
  id: string;
  candidateName: string;
  role: string;
  date: string;
  status: string;
  totalScore: number | null;
  maxScore: number | null;
  scoringStatus: string;
  isCalibrationAnchor: boolean;
}

interface Position {
  id: string;
  title: string;
  jdText: string;
  jdFileName: string | null;
  status: "OPEN" | "CLOSED";
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  interviews: Interview[];
}

export default function PositionDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [position, setPosition] = useState<Position | null>(null);
  const [loading, setLoading] = useState(true);
  const [jdExpanded, setJdExpanded] = useState(false);
  const [sortBy, setSortBy] = useState<"score" | "date">("score");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Fetch Position Detail
  const fetchPositionDetail = async () => {
    try {
      const res = await fetch(`/api/positions/${params.id}`);
      const data = await res.json();
      if (data.success) {
        setPosition(data.data);
      } else {
        alert("Position not found");
        router.push("/dashboard");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPositionDetail();
  }, [params.id]);

  // Toggle Position Status (Close/Reopen)
  const handleToggleStatus = async () => {
    if (!position) return;
    const newStatus = position.status === "OPEN" ? "CLOSED" : "OPEN";
    try {
      const res = await fetch(`/api/positions/${position.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setPosition(prev => prev ? { 
          ...prev, 
          status: newStatus, 
          closedAt: newStatus === "CLOSED" ? new Date().toISOString() : null 
        } : null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Set or Reset Calibration Anchor
  const handleUpdateAnchor = async (interviewId: string | null) => {
    if (!position) return;
    try {
      const res = await fetch(`/api/positions/${position.id}/anchor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interviewId }),
      });
      const data = await res.json();
      if (data.success) {
        // Refresh local state
        setPosition(prev => {
          if (!prev) return null;
          const updatedInterviews = prev.interviews.map(i => ({
            ...i,
            isCalibrationAnchor: interviewId === null ? false : i.id === interviewId
          }));
          return {
            ...prev,
            interviews: updatedInterviews
          };
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Handle table sorting
  const handleSort = (field: "score" | "date") => {
    if (sortBy === field) {
      setSortOrder(prev => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#0B1B3D] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 mt-4 font-medium animate-pulse">Loading position details...</p>
      </div>
    );
  }

  if (!position) return null;

  // Find the active calibration anchor
  // (Prompt: the first interview is the anchor, or whichever has isCalibrationAnchor = true)
  const anchorInterview = position.interviews.find(i => i.isCalibrationAnchor) || null;

  // Sort interviews
  const sortedInterviews = [...position.interviews].sort((a, b) => {
    if (sortBy === "score") {
      // Unscored/null elements should go to the bottom
      const scoreA = a.totalScore !== null ? a.totalScore : -1;
      const scoreB = b.totalScore !== null ? b.totalScore : -1;
      return sortOrder === "desc" ? scoreB - scoreA : scoreA - scoreB;
    } else {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
    }
  });

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-slate-900 font-sans antialiased pb-12">
      {/* Header */}
      <header className="bg-[#0B1B3D] text-white border-b shadow-md print:hidden">
        <div className="container mx-auto px-6 py-4 flex justify-between items-center max-w-7xl">
          <Link href="/dashboard" className="flex items-center gap-2 hover:text-teal-400 transition-colors">
            <span className="text-lg">←</span>
            <span className="font-semibold text-sm">Dashboard</span>
          </Link>
          <div className="bg-teal-500 px-3 py-1 rounded-md text-sm font-bold shadow-sm">
            InterviewIQ
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="container mx-auto px-6 py-10 max-w-7xl">
        
        {/* Position Title & Status Badge Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8 bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <h2 className="text-3xl font-extrabold text-[#0B1B3D] tracking-tight">{position.title}</h2>
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold tracking-wider border ${
                position.status === "OPEN"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}>
                {position.status}
              </span>
            </div>
            <p className="text-slate-500 text-sm">
              Created {new Date(position.createdAt).toLocaleDateString()} • {position.interviews.length} candidates interviewed
            </p>
          </div>

          <div className="flex gap-4 w-full md:w-auto">
            <Button
              onClick={handleToggleStatus}
              variant="outline"
              className="flex-1 md:flex-none border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold py-5 px-6 rounded-xl transition-all"
            >
              {position.status === "OPEN" ? "Close Position" : "Reopen Position"}
            </Button>
            
            {position.status === "OPEN" && (
              <Link href={`/interview/new?positionId=${position.id}`} className="flex-1 md:flex-none">
                <Button className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-5 px-6 rounded-xl shadow-md transition-all">
                  Interview More
                </Button>
              </Link>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* Left Column: JD & Actions */}
          <div className="lg:col-span-1 space-y-6">
            
            {/* Job Description Card */}
            <Card className="shadow-sm rounded-2xl border-slate-100 overflow-hidden bg-white">
              <CardHeader className="bg-slate-50/50 border-b border-slate-100/60 pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-base font-bold text-[#0B1B3D]">Job Description</CardTitle>
                <button
                  onClick={() => setJdExpanded(!jdExpanded)}
                  className="text-xs text-teal-600 hover:text-teal-700 font-bold transition-colors"
                >
                  {jdExpanded ? "Collapse" : "Expand"}
                </button>
              </CardHeader>
              <CardContent className="pt-4 text-sm text-slate-600 leading-relaxed">
                {position.jdFileName && (
                  <p className="text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-100 rounded-lg p-2 mb-3 truncate">
                    📄 {position.jdFileName}
                  </p>
                )}
                <div className={`transition-all duration-300 relative ${jdExpanded ? "" : "max-h-48 overflow-hidden"}`}>
                  <p className="whitespace-pre-line text-xs font-mono">{position.jdText}</p>
                  
                  {!jdExpanded && (
                    <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent pointer-events-none" />
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions Card */}
            {position.status === "OPEN" && (
              <Card className="shadow-sm rounded-2xl border-slate-100 bg-[#0B1B3D] text-white">
                <CardContent className="p-6 text-center space-y-4">
                  <h3 className="text-lg font-bold">Ready to Evaluate?</h3>
                  <p className="text-xs text-slate-300">
                    Skip the JD step entirely! Upload a candidate's CV directly to generate standardized questions tailored to this position.
                  </p>
                  <Link href={`/interview/new?positionId=${position.id}`} className="block">
                    <Button className="w-full bg-teal-500 hover:bg-teal-600 text-white font-bold py-5 rounded-xl transition-all shadow-md">
                      + Interview Candidate
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column: Candidates & Calibration */}
          <div className="lg:col-span-3 space-y-6">
            
            {/* Calibration Section */}
            <Card className="shadow-sm rounded-2xl border-slate-100 bg-white">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#0B1B3D] flex items-center gap-2">
                      <span className="text-amber-500 text-xl">★</span> Calibration Anchor
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      This is the benchmark candidate whose generated questions and rubrics are injected as context for all future evaluations of this position.
                    </p>
                  </div>
                  
                  {anchorInterview && (
                    <Button
                      onClick={() => handleUpdateAnchor(null)}
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 font-semibold rounded-lg text-xs"
                    >
                      Reset Anchor
                    </Button>
                  )}
                </div>

                <div className="mt-4 border border-amber-100 rounded-xl p-4 bg-amber-50/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  {anchorInterview ? (
                    <div>
                      <h4 className="font-extrabold text-[#0B1B3D] text-base">{anchorInterview.candidateName}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Scored: <span className="font-semibold text-slate-800">{anchorInterview.totalScore !== null ? `${anchorInterview.totalScore}/${anchorInterview.maxScore}` : "Pending"}</span> • Evaluated {new Date(anchorInterview.date).toLocaleDateString()}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 italic">
                      No calibration anchor set. By default, the first candidate is used, or you can click "Make Anchor" below.
                    </p>
                  )}
                  {anchorInterview && (
                    <Link href={`/interview/${anchorInterview.id}`}>
                      <Button size="sm" className="bg-[#0B1B3D] hover:bg-[#152D61] text-xs font-semibold rounded-lg">
                        View Anchor Paper
                      </Button>
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Candidates Table */}
            <Card className="shadow-sm rounded-2xl border-slate-100 overflow-hidden bg-white">
              <CardHeader className="border-b border-slate-100/60 flex flex-row justify-between items-center pb-3">
                <CardTitle className="text-lg font-bold text-[#0B1B3D]">Candidates</CardTitle>
                <div className="flex gap-2 text-xs font-semibold text-slate-400">
                  <span>Sort by:</span>
                  <button
                    onClick={() => handleSort("score")}
                    className={`hover:text-slate-800 ${sortBy === "score" ? "text-teal-600 font-bold" : ""}`}
                  >
                    Score {sortBy === "score" ? (sortOrder === "desc" ? "↓" : "↑") : ""}
                  </button>
                  <span className="text-slate-200">|</span>
                  <button
                    onClick={() => handleSort("date")}
                    className={`hover:text-slate-800 ${sortBy === "date" ? "text-teal-600 font-bold" : ""}`}
                  >
                    Date {sortBy === "date" ? (sortOrder === "desc" ? "↓" : "↑") : ""}
                  </button>
                </div>
              </CardHeader>
              
              <CardContent className="p-0">
                {sortedInterviews.length === 0 ? (
                  <div className="text-center py-16 text-slate-400">
                    <p className="text-sm font-medium">No candidates interviewed for this position yet.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left border-collapse">
                      <thead className="text-xs text-slate-400 font-bold uppercase tracking-wider bg-slate-50 border-b border-slate-100">
                        <tr>
                          <th className="px-6 py-4">Candidate Name</th>
                          <th className="px-6 py-4">Date Interviewed</th>
                          <th className="px-6 py-4">Score</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedInterviews.map((cand) => {
                          const isAnchor = cand.isCalibrationAnchor || (anchorInterview === null && sortedInterviews[0]?.id === cand.id);
                          return (
                            <tr key={cand.id} className="border-b last:border-0 hover:bg-slate-50/50 transition-colors">
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <Link href={`/interview/${cand.id}`} className="font-bold text-[#0B1B3D] hover:text-teal-600 hover:underline transition-all">
                                    {cand.candidateName}
                                  </Link>
                                  {isAnchor && (
                                    <span className="inline-flex items-center bg-amber-50 text-amber-700 text-[10px] font-extrabold px-1.5 py-0.5 rounded-md border border-amber-200">
                                      ★ Anchor
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-4 text-slate-500">
                                {new Date(cand.date).toLocaleDateString()}
                              </td>
                              <td className="px-6 py-4 font-bold text-slate-800">
                                {cand.totalScore !== null ? `${cand.totalScore}/${cand.maxScore}` : <span className="text-slate-400 font-normal italic">Pending</span>}
                              </td>
                              <td className="px-6 py-4">
                                <span className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold border ${
                                  cand.scoringStatus === "COMPLETED"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : cand.scoringStatus === "IN_PROGRESS"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                }`}>
                                  {cand.scoringStatus || "PENDING"}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-right flex items-center justify-end gap-3">
                                {!isAnchor && (
                                  <button
                                    onClick={() => handleUpdateAnchor(cand.id)}
                                    className="text-xs text-slate-400 hover:text-amber-600 font-bold hover:bg-amber-50 px-2 py-1 rounded transition-all"
                                  >
                                    Make Anchor
                                  </button>
                                )}
                                <Link href={`/interview/${cand.id}`} className="text-teal-600 hover:text-teal-700 font-bold text-xs hover:underline">
                                  View Paper
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
