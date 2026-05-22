"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface ScoringInterfaceProps {
  interview: {
    id: string;
    candidateName: string;
    role: string;
    date: Date | string;
    status: string;
    totalScore: number | null;
    maxScore: number | null;
    scoringStatus: string;
    scores: string | null; // stores JSON of per-question scores
    positionId: string | null;
  };
  parsedPaper: any;
}

export function ScoringInterface({ interview, parsedPaper }: ScoringInterfaceProps) {
  const [scores, setScores] = useState<Record<string, number>>({});
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveIndicator, setSaveIndicator] = useState<"IDLE" | "SAVING" | "SAVED" | "ERROR">("IDLE");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Load initial scores
  useEffect(() => {
    if (interview.scores) {
      try {
        setScores(JSON.parse(interview.scores));
      } catch (e) {
        console.error("Failed to parse initial scores:", e);
      }
    }
  }, [interview.scores]);

  // Toast auto-clear
  useEffect(() => {
    if (toastMsg) {
      const timer = setTimeout(() => setToastMsg(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMsg]);

  // Count total questions in paper
  let totalQuestions = 0;
  parsedPaper.sections?.forEach((section: any) => {
    if (section.questions && Array.isArray(section.questions)) {
      totalQuestions += section.questions.length;
    }
  });
  if (totalQuestions === 0) totalQuestions = 6; // fallback

  const maxPossibleScore = 60; // always 60 since we always generate exactly 6 questions

  // Running calculations
  const scoredCount = Object.keys(scores).length;
  const currentTotalScore = Object.values(scores).reduce((sum, val) => sum + val, 0);

  // Handle manual score update
  const handleScoreChange = (qKey: string, val: number) => {
    let score = Math.max(1, Math.min(10, val));
    if (isNaN(score)) return;

    setScores((prev) => ({
      ...prev,
      [qKey]: score,
    }));
    setHasChanges(true);
    setSaveIndicator("IDLE");
  };

  // Preset categories
  const handlePresetClick = (qKey: string, category: "WEAK" | "AVERAGE" | "STRONG") => {
    let val = 6; // Average fallback
    if (category === "WEAK") val = 3;
    if (category === "STRONG") val = 9;

    setScores((prev) => ({
      ...prev,
      [qKey]: val,
    }));
    setHasChanges(true);
    setSaveIndicator("IDLE");
  };

  // Get matching preset highlighted state
  const getPresetHighlight = (qKey: string, category: "WEAK" | "AVERAGE" | "STRONG") => {
    const val = scores[qKey];
    if (val === undefined) return false;
    if (category === "WEAK" && val >= 1 && val <= 4) return true;
    if (category === "AVERAGE" && val >= 5 && val <= 7) return true;
    if (category === "STRONG" && val >= 8 && val <= 10) return true;
    return false;
  };

  // Save scores to backend
  const saveScoresToBackend = async (showToast = false) => {
    setIsSaving(true);
    setSaveIndicator("SAVING");
    try {
      const res = await fetch(`/api/interviews/${interview.id}/scores`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scores }),
      });
      const data = await res.json();
      if (data.success) {
        setHasChanges(false);
        setSaveIndicator("SAVED");
        if (showToast) {
          setToastMsg("Scores saved successfully! Calibration database updated.");
        }
        // Fade save indicator after 3 seconds
        setTimeout(() => {
          setSaveIndicator(prev => prev === "SAVED" ? "IDLE" : prev);
        }, 3000);
      } else {
        setSaveIndicator("ERROR");
      }
    } catch (err) {
      console.error(err);
      setSaveIndicator("ERROR");
    } finally {
      setIsSaving(false);
    }
  };

  // Auto-save every 30 seconds if changes exist
  useEffect(() => {
    const interval = setInterval(() => {
      if (hasChanges && !isSaving) {
        saveScoresToBackend(false);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [hasChanges, isSaving, scores]);

  // Flatten and count global indices of questions to render them
  let globalQIndex = 0;

  return (
    <div className="min-h-screen bg-[#FAF9F5] py-8 text-slate-900 font-sans antialiased pb-24">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0B1B3D] text-white border border-teal-500 px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-200">
          <span className="text-teal-400 font-bold text-lg">✓</span>
          <span className="text-sm font-semibold">{toastMsg}</span>
        </div>
      )}

      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Navigation & Standard Controls Banner */}
        <div className="flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-100 print:hidden">
          <Link href={interview.positionId ? `/positions/${interview.positionId}` : "/dashboard"}>
            <Button variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold">
              ← {interview.positionId ? "Back to Position" : "Back to Dashboard"}
            </Button>
          </Link>
          <div className="flex gap-4">
            <Button variant="secondary" className="bg-[#E5F5F3] hover:bg-[#CCECE8] text-[#0D9488] font-bold border-none transition-all" onClick={() => window.print()}>
              Print / Save PDF
            </Button>
          </div>
        </div>

        {/* Scoreboard Dashboard Card */}
        <div className="bg-white rounded-3xl p-6 shadow-md border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 print:hidden">
          <div className="space-y-1.5 flex-1 w-full">
            <h3 className="text-base font-bold text-slate-400 uppercase tracking-wider">Evaluation Scorecard</h3>
            <div className="flex flex-wrap items-baseline gap-x-4">
              <span className="text-4xl font-extrabold text-[#0B1B3D]">
                Total: {currentTotalScore}/{maxPossibleScore}
              </span>
              <span className="text-sm font-semibold text-slate-500">
                {scoredCount} of {totalQuestions} questions scored
              </span>
            </div>
            
            {/* Progress Bar */}
            <div className="w-full bg-slate-100 h-2.5 rounded-full mt-3 overflow-hidden border border-slate-50">
              <div 
                className="bg-teal-500 h-full rounded-full transition-all duration-500 ease-out" 
                style={{ width: `${(scoredCount / totalQuestions) * 100}%` }}
              />
            </div>
          </div>

          {/* Action & Status Indicator Box */}
          <div className="flex items-center gap-4 w-full md:w-auto justify-end">
            {saveIndicator === "SAVING" && (
              <span className="text-xs text-slate-400 flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
                Auto-saving...
              </span>
            )}
            {saveIndicator === "SAVED" && (
              <span className="text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full font-bold animate-pulse">
                ✓ Saved
              </span>
            )}
            {saveIndicator === "ERROR" && (
              <span className="text-xs text-red-600 bg-red-50 border border-red-100 px-2.5 py-1 rounded-full font-bold">
                ⚠️ Save failed
              </span>
            )}
            {hasChanges && saveIndicator === "IDLE" && (
              <span className="text-xs text-amber-500 bg-amber-50 border border-amber-100 px-2.5 py-1 rounded-full font-semibold">
                Unsaved changes
              </span>
            )}

            <Button
              onClick={() => saveScoresToBackend(true)}
              disabled={isSaving}
              className="bg-[#0B1B3D] hover:bg-[#152D61] text-white font-bold px-6 py-5 rounded-xl transition-all shadow-md"
            >
              {isSaving ? "Saving..." : "Save Scores"}
            </Button>
          </div>
        </div>

        {/* Paper Content - Optimized for Print */}
        <div className="bg-white p-12 rounded-3xl shadow-xl border border-slate-100/50 print:shadow-none print:p-0 print:border-none">
          {/* Header */}
          <div className="border-b-4 border-[#0B1B3D] pb-6 mb-8 flex justify-between items-end">
            <div>
              <h1 className="text-4xl font-extrabold text-[#0B1B3D] tracking-tight mb-2">
                InterviewIQ <span className="font-light text-2xl text-slate-400">| The Sleep Company</span>
              </h1>
              <h2 className="text-2xl font-extrabold text-slate-800 mt-4">{parsedPaper.candidateName}</h2>
              <p className="text-sm font-semibold text-teal-600 mt-0.5">Role: {parsedPaper.role}</p>
            </div>
            <div className="text-right text-xs font-bold text-slate-400 uppercase tracking-widest space-y-1">
              <p>Date: {new Date(interview.date).toLocaleDateString()}</p>
              <p>Duration: {parsedPaper.totalDurationMinutes} mins</p>
              {parsedPaper.usedCalibrationAnchor && (
                <p className="text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200 mt-2 font-bold inline-block">
                  ✓ Calibrated to Anchor
                </p>
              )}
            </div>
          </div>

          {/* Alerts & Notes */}
          <div className="space-y-4 mb-8">
            {parsedPaper.experienceMatchFlag && (
              <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl text-amber-900 text-sm">
                <strong>Experience Mismatch Flag:</strong> {parsedPaper.experienceMatchFlag}
              </div>
            )}
            
            {parsedPaper.interviewerNotes && (
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs text-slate-700 font-medium">
                <strong>Interviewer Notes:</strong> {parsedPaper.interviewerNotes}
              </div>
            )}

            {parsedPaper.redFlagProbes && parsedPaper.redFlagProbes.length > 0 && (
              <div className="bg-red-50 border border-red-200 p-4 rounded-xl">
                <strong className="text-red-700 block mb-2 text-sm">Red Flag Probes (Explore neutrally):</strong>
                <ul className="list-disc pl-5 text-red-900 text-xs space-y-1 font-medium">
                  {parsedPaper.redFlagProbes.map((probe: string, idx: number) => (
                    <li key={idx}>{probe}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Sections */}
          <div className="space-y-12">
            {parsedPaper.sections?.map((section: any, sIdx: number) => (
              <div key={sIdx} className="break-inside-avoid">
                <div className="flex justify-between items-center bg-slate-50 p-4 rounded-t-2xl border-b-2 border-slate-200 mb-6">
                  <h3 className="text-lg font-bold text-[#0B1B3D]">{section.name}</h3>
                  <span className="font-mono bg-white border border-slate-200 px-3 py-1 rounded-lg shadow-sm text-xs font-bold text-[#0B1B3D]">
                    {section.allocatedMinutes} mins
                  </span>
                </div>
                
                <div className="space-y-8 pl-0 md:pl-4">
                  {section.questions.map((q: any, qIdx: number) => {
                    globalQIndex++;
                    const qKey = `q${globalQIndex}`;
                    const currentScore = scores[qKey] || "";

                    return (
                      <div key={qIdx} className="space-y-4 pb-6 border-b border-dashed border-slate-200 last:border-0 break-inside-avoid">
                        <div className="flex flex-col lg:flex-row gap-6">
                          <span className="text-lg font-extrabold text-slate-300">Q{qIdx + 1}.</span>
                          <div className="flex-1 space-y-4">
                            <p className="text-lg font-bold text-[#0B1B3D] leading-snug">{q.questionText}</p>
                            
                            {/* Follow ups */}
                            {q.followUps && q.followUps.length > 0 && (
                              <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-4">
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Probing Follow-ups</p>
                                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1.5">
                                  {q.followUps.map((fu: string, fIdx: number) => (
                                    <li key={fIdx}>{fu}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* Rubric */}
                            <div className="bg-slate-50/80 rounded-xl border border-slate-100 p-4">
                              <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-3">Evaluation Rubric (STAR)</p>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-medium">
                                <div className="space-y-1">
                                  <span className="text-emerald-700 font-extrabold bg-emerald-100 px-2 py-0.5 rounded text-[10px] uppercase border border-emerald-200">Strong (8-10)</span>
                                  <p className="text-slate-600 leading-relaxed mt-1.5">{q.rubric.strong}</p>
                                </div>
                                <div className="space-y-1 border-t md:border-t-0 md:border-x border-slate-200/60 pt-3 md:pt-0 md:px-4">
                                  <span className="text-amber-700 font-extrabold bg-amber-100 px-2 py-0.5 rounded text-[10px] uppercase border border-amber-200">Average (5-7)</span>
                                  <p className="text-slate-600 leading-relaxed mt-1.5">{q.rubric.average}</p>
                                </div>
                                <div className="space-y-1 border-t md:border-t-0 pt-3 md:pt-0">
                                  <span className="text-red-700 font-extrabold bg-red-100 px-2 py-0.5 rounded text-[10px] uppercase border border-red-200">Weak (1-4)</span>
                                  <p className="text-slate-600 leading-relaxed mt-1.5">{q.rubric.weak}</p>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          {/* Score Input Card */}
                          <div className="w-full lg:w-64 bg-slate-50/50 border border-slate-200/60 rounded-2xl p-4 flex flex-col justify-between print:hidden">
                            <div className="mb-3">
                              <span className="text-xs font-extrabold text-slate-400 uppercase tracking-widest block mb-2">Assign Score</span>
                              
                              {/* 1-10 Slider / Presets */}
                              <div className="flex flex-col gap-2">
                                <button
                                  type="button"
                                  onClick={() => handlePresetClick(qKey, "STRONG")}
                                  className={`py-2 px-3 text-xs font-extrabold rounded-lg border transition-all flex justify-between items-center ${
                                    getPresetHighlight(qKey, "STRONG")
                                      ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  <span>Strong (8-10)</span>
                                  <span className={getPresetHighlight(qKey, "STRONG") ? "text-white" : "text-emerald-600"}>★ 9</span>
                                </button>
                                
                                <button
                                  type="button"
                                  onClick={() => handlePresetClick(qKey, "AVERAGE")}
                                  className={`py-2 px-3 text-xs font-extrabold rounded-lg border transition-all flex justify-between items-center ${
                                    getPresetHighlight(qKey, "AVERAGE")
                                      ? "bg-amber-500 border-amber-500 text-white shadow-sm"
                                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  <span>Average (5-7)</span>
                                  <span className={getPresetHighlight(qKey, "AVERAGE") ? "text-white" : "text-amber-600"}>★ 6</span>
                                </button>
                                
                                <button
                                  type="button"
                                  onClick={() => handlePresetClick(qKey, "WEAK")}
                                  className={`py-2 px-3 text-xs font-extrabold rounded-lg border transition-all flex justify-between items-center ${
                                    getPresetHighlight(qKey, "WEAK")
                                      ? "bg-red-500 border-red-500 text-white shadow-sm"
                                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  <span>Weak (1-4)</span>
                                  <span className={getPresetHighlight(qKey, "WEAK") ? "text-white" : "text-red-600"}>★ 3</span>
                                </button>
                              </div>
                            </div>

                            {/* Manual Numeric Input Field */}
                            <div className="border-t border-slate-200/60 pt-3 flex items-center justify-between">
                              <label className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Manual Score:</label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min="1"
                                  max="10"
                                  value={currentScore}
                                  onChange={(e) => handleScoreChange(qKey, parseInt(e.target.value))}
                                  placeholder="—"
                                  className="w-12 h-9 text-center font-extrabold text-sm border-2 border-slate-200 rounded-lg focus:border-teal-500 focus:outline-none bg-white"
                                />
                                <span className="text-xs font-bold text-slate-400">/ 10</span>
                              </div>
                            </div>
                          </div>

                          {/* Print Only Score Representation */}
                          <div className="hidden print:block w-24">
                            <div className="border-2 border-slate-300 rounded-lg h-24 flex flex-col items-center justify-center bg-slate-50">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Score</span>
                              <span className="text-2xl font-black text-[#0B1B3D]">
                                {scores[qKey] || "—"}
                              </span>
                              <div className="border-b-2 border-slate-300 w-12 mt-1"></div>
                              <span className="text-[10px] text-slate-400 mt-1">/ 10</span>
                            </div>
                          </div>

                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center text-xs font-semibold text-slate-400 border-t pt-8 print:block">
            Generated by InterviewIQ for The Sleep Company. Strictly confidential.
          </div>
        </div>

        {/* Footer Scoreboard Controls */}
        <div className="bg-white rounded-3xl p-6 shadow-md border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6 print:hidden">
          <div>
            <h4 className="text-base font-bold text-[#0B1B3D]">Finished evaluating?</h4>
            <p className="text-xs text-slate-400 mt-0.5">Click save to record all scores in the candidate dashboard.</p>
          </div>
          <Button
            onClick={() => saveScoresToBackend(true)}
            disabled={isSaving}
            className="w-full md:w-auto bg-[#0B1B3D] hover:bg-[#152D61] text-white font-extrabold px-8 py-5 rounded-xl transition-all shadow-md"
          >
            {isSaving ? "Saving..." : "Save and Sync Scores"}
          </Button>
        </div>

      </div>
    </div>
  );
}
