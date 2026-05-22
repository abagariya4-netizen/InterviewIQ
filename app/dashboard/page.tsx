"use client";

import { useState, useEffect, useRef } from "react";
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
  candidatesCount: number;
  avgScore: number;
  topScore: number;
  maxPossibleScore: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ACTIVE" | "CLOSED" | "ALL">("ACTIVE");
  const [activeKebabId, setActiveKebabId] = useState<string | null>(null);
  const [sessionUser, setSessionUser] = useState<string>("");
  const kebabRef = useRef<HTMLDivElement>(null);

  // Fetch Positions
  const fetchPositions = async () => {
    try {
      const res = await fetch("/api/positions");
      const data = await res.json();
      if (data.success) {
        setPositions(data.data);
      }
    } catch (err) {
      console.error("Error loading positions:", err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch session info
  useEffect(() => {
    const fetchSession = async () => {
      try {
        const res = await fetch("/api/auth/session");
        const data = await res.json();
        if (data?.user?.email) {
          setSessionUser(data.user.email);
        } else {
          // If no session on client, we can redirect
          router.push("/");
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchSession();
    fetchPositions();
  }, [router]);

  // Click outside to close kebab menu
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (kebabRef.current && !kebabRef.current.contains(event.target as Node)) {
        setActiveKebabId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close / Reopen position
  const handleToggleStatus = async (id: string, currentStatus: "OPEN" | "CLOSED") => {
    setActiveKebabId(null);
    const newStatus = currentStatus === "OPEN" ? "CLOSED" : "OPEN";
    try {
      const res = await fetch(`/api/positions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        // Update state
        setPositions(prev =>
          prev.map(pos => (pos.id === id ? { ...pos, status: newStatus, closedAt: newStatus === "CLOSED" ? new Date().toISOString() : null } : pos))
        );
      }
    } catch (err) {
      console.error("Failed to update status", err);
    }
  };

  // Delete position
  const handleDeletePosition = async (id: string) => {
    setActiveKebabId(null);
    if (!confirm("Are you sure you want to delete this position? This will dissociate all associated interviews.")) {
      return;
    }
    try {
      const res = await fetch(`/api/positions/${id}?cascade=false`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setPositions(prev => prev.filter(pos => pos.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete position", err);
    }
  };

  // Filtered positions list
  const filteredPositions = positions.filter(pos => {
    if (filter === "ACTIVE") return pos.status === "OPEN";
    if (filter === "CLOSED") return pos.status === "CLOSED";
    return true;
  });

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-slate-900 font-sans antialiased">
      {/* Premium Header */}
      <header className="border-b bg-[#0B1B3D] text-white shadow-md">
        <div className="container mx-auto px-6 py-4 flex justify-between items-center max-w-7xl">
          <div className="flex items-center gap-3">
            <div className="bg-teal-500 p-2 rounded-lg text-white font-bold text-lg shadow-sm">
              IQ
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              InterviewIQ <span className="font-light text-slate-300">| The Sleep Company</span>
            </h1>
          </div>
          <div className="flex gap-4 items-center">
            <span className="text-sm font-medium text-slate-200 bg-white/10 px-3 py-1.5 rounded-full border border-white/10">
              {sessionUser}
            </span>
            <Link href="/api/auth/signout">
              <Button variant="outline" size="sm" className="text-white border-white/20 bg-transparent hover:bg-white/10 hover:text-white transition-all">
                Sign Out
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Dashboard Area */}
      <main className="container mx-auto px-6 py-10 max-w-7xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h2 className="text-3xl font-extrabold text-[#0B1B3D] tracking-tight">Open Positions</h2>
            <p className="text-slate-500 mt-1 text-sm">Manage candidate evaluations organized by positions and roles.</p>
          </div>
          
          <Link href="/interview/new">
            <Button className="bg-[#0B1B3D] hover:bg-[#152D61] text-white font-semibold py-6 px-6 rounded-xl shadow-lg hover:shadow-xl transition-all duration-200">
              + New Interview
            </Button>
          </Link>
        </div>

        {/* Filters / Tabs */}
        <div className="flex border-b border-slate-200 mb-8 gap-6 text-sm">
          <button
            onClick={() => setFilter("ACTIVE")}
            className={`pb-3 font-semibold transition-all relative ${
              filter === "ACTIVE" 
                ? "text-teal-600 border-b-2 border-teal-600 font-bold" 
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Active Positions
            {positions.filter(p => p.status === "OPEN").length > 0 && (
              <span className="ml-1.5 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-xs font-bold border border-teal-100">
                {positions.filter(p => p.status === "OPEN").length}
              </span>
            )}
          </button>
          <button
            onClick={() => setFilter("CLOSED")}
            className={`pb-3 font-semibold transition-all relative ${
              filter === "CLOSED" 
                ? "text-teal-600 border-b-2 border-teal-600 font-bold" 
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Closed Positions
            {positions.filter(p => p.status === "CLOSED").length > 0 && (
              <span className="ml-1.5 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                {positions.filter(p => p.status === "CLOSED").length}
              </span>
            )}
          </button>
          <button
            onClick={() => setFilter("ALL")}
            className={`pb-3 font-semibold transition-all relative ${
              filter === "ALL" 
                ? "text-teal-600 border-b-2 border-teal-600 font-bold" 
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            All Positions
            {positions.length > 0 && (
              <span className="ml-1.5 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                {positions.length}
              </span>
            )}
          </button>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-[#0B1B3D] border-t-transparent rounded-full animate-spin"></div>
            <p className="text-slate-500 mt-4 font-medium animate-pulse">Loading positions...</p>
          </div>
        ) : filteredPositions.length === 0 ? (
          /* Empty State */
          <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-16 text-center shadow-sm max-w-xl mx-auto my-12">
            <div className="w-16 h-16 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center mx-auto mb-6 border border-teal-100">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">No positions yet</h3>
            <p className="text-slate-500 mb-8 max-w-sm mx-auto text-sm leading-relaxed">
              Generate your first interview to create a position, or configure details to manage multiple candidates for a single role.
            </p>
            <Link href="/interview/new">
              <Button className="bg-[#0B1B3D] hover:bg-[#152D61] text-white font-semibold px-6 py-5 rounded-xl shadow-md transition-all">
                Generate First Interview
              </Button>
            </Link>
          </div>
        ) : (
          /* Grid of Position Cards */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative" ref={kebabRef}>
            {filteredPositions.map(pos => {
              const isOpen = pos.status === "OPEN";
              return (
                <div
                  key={pos.id}
                  className="group relative bg-white border border-slate-100 rounded-2xl p-6 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    {/* Header: Title and Status Badge */}
                    <div className="flex justify-between items-start gap-4 mb-4">
                      <div>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide border ${
                          isOpen
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}>
                          {pos.status}
                        </span>
                        <h3 className="text-xl font-bold text-[#0B1B3D] mt-2 group-hover:text-teal-600 transition-colors line-clamp-1">
                          {pos.title}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                          Created {new Date(pos.createdAt).toLocaleDateString()}
                        </p>
                      </div>

                      {/* Kebab Action Menu */}
                      <div className="relative">
                        <button
                          onClick={() => setActiveKebabId(activeKebabId === pos.id ? null : pos.id)}
                          className="w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-all focus:outline-none"
                        >
                          <span className="font-bold text-lg">⋮</span>
                        </button>
                        
                        {activeKebabId === pos.id && (
                          <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1.5 animate-in fade-in slide-in-from-top-2 duration-150">
                            <button
                              onClick={() => handleToggleStatus(pos.id, pos.status)}
                              className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 font-medium transition-colors"
                            >
                              {isOpen ? "Close Position" : "Reopen Position"}
                            </button>
                            <div className="border-t border-slate-100 my-1"></div>
                            <button
                              onClick={() => handleDeletePosition(pos.id)}
                              className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 font-semibold transition-colors"
                            >
                              Delete Position
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Stats Section */}
                    <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-3.5 mb-6 text-center border border-slate-100">
                      <div className="flex flex-col">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Candidates</span>
                        <span className="text-lg font-extrabold text-[#0B1B3D] mt-1">{pos.candidatesCount}</span>
                      </div>
                      <div className="flex flex-col border-x border-slate-200">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Avg Score</span>
                        <span className="text-lg font-extrabold text-[#0B1B3D] mt-1">
                          {pos.avgScore > 0 ? `${pos.avgScore}/${pos.maxPossibleScore}` : "—"}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Top Score</span>
                        <span className="text-lg font-extrabold text-teal-600 mt-1">
                          {pos.topScore > 0 ? `${pos.topScore}/${pos.maxPossibleScore}` : "—"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex gap-3 pt-2">
                    <Link href={`/positions/${pos.id}`} className="flex-1">
                      <Button
                        variant="secondary"
                        className="w-full bg-[#E5F5F3] hover:bg-[#CCECE8] text-[#0D9488] font-bold py-5 rounded-xl border-none transition-all duration-200 text-sm"
                      >
                        View Candidates
                      </Button>
                    </Link>

                    {isOpen && (
                      <Link href={`/interview/new?positionId=${pos.id}`} className="flex-1">
                        <Button
                          className="w-full bg-[#0B1B3D] hover:bg-[#152D61] text-white font-bold py-5 rounded-xl transition-all duration-200 text-sm"
                        >
                          Interview More
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
