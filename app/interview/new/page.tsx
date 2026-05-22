"use client";

import { useState, useEffect, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter, useSearchParams } from "next/navigation";

const TRAITS = [
  { id: "hustle", label: "Hustle", desc: "Resourceful and moves fast." },
  { id: "hardwork", label: "Hardwork", desc: "Persistent effort over time." },
  { id: "agility", label: "Agility", desc: "Adapts quickly to change." },
  { id: "ownership", label: "Ownership", desc: "Takes accountability for outcomes." },
  { id: "leadership", label: "Leadership", desc: "Guides and inspires others." },
  { id: "communication", label: "Communication", desc: "Clear and effective exchange of ideas." },
  { id: "problem-solving", label: "Problem-solving", desc: "Finds solutions to difficult issues." },
  { id: "collaboration", label: "Collaboration", desc: "Works well with others." },
  { id: "resilience", label: "Resilience", desc: "Bounces back from setbacks." },
  { id: "customer-obsession", label: "Customer-obsession", desc: "Prioritizes customer needs above all." },
];

function NewInterviewForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const positionId = searchParams.get("positionId");

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");

  // Step 1 State
  const [jdText, setJdText] = useState("");
  const [cvText, setCvText] = useState("");
  const [roleName, setRoleName] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [positionTitle, setPositionTitle] = useState("");
  const [isExistingPosition, setIsExistingPosition] = useState(false);
  const [hasExistingConfig, setHasExistingConfig] = useState(false);

  // Step 2 State
  const [duration, setDuration] = useState(30);
  const [includeCaseStudy, setIncludeCaseStudy] = useState(false);
  const [caseStudyMinutes, setCaseStudyMinutes] = useState(10);
  const [domainTopics, setDomainTopics] = useState("");
  const [selectedTraits, setSelectedTraits] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState("Mid");
  const [mixPreference, setMixPreference] = useState("balanced"); // more behavioral, balanced, more scenario-based

  // Load position details if positionId is provided
  useEffect(() => {
    if (positionId) {
      setLoading(true);
      setLoadingMsg("Loading position details...");
      fetch(`/api/positions/${positionId}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.data) {
            setRoleName(data.data.title);
            setPositionTitle(data.data.title);
            setJdText(data.data.jdText);
            setIsExistingPosition(true);

            // Pre-fill interview configuration if it exists on the position
            if (data.data.defaultDuration !== null && data.data.defaultDuration !== undefined) {
              setDuration(data.data.defaultDuration);
              setHasExistingConfig(true);
            }
            if (data.data.difficultyLevel !== null && data.data.difficultyLevel !== undefined) {
              setDifficulty(data.data.difficultyLevel);
            }
            if (data.data.includeCaseStudy !== null && data.data.includeCaseStudy !== undefined) {
              setIncludeCaseStudy(data.data.includeCaseStudy);
            }
            if (data.data.domainTopics !== null && data.data.domainTopics !== undefined) {
              setDomainTopics(data.data.domainTopics);
            }
            if (data.data.softSkillTraits !== null && data.data.softSkillTraits !== undefined) {
              try {
                const parsedTraits = JSON.parse(data.data.softSkillTraits);
                if (Array.isArray(parsedTraits)) {
                  setSelectedTraits(parsedTraits);
                } else {
                  setSelectedTraits(data.data.softSkillTraits.split(",").map((t: string) => t.trim()).filter((t: string) => t));
                }
              } catch {
                setSelectedTraits(data.data.softSkillTraits.split(",").map((t: string) => t.trim()).filter((t: string) => t));
              }
            }
          }
        })
        .catch((err) => console.error("Error loading position:", err))
        .finally(() => {
          setLoading(false);
          setLoadingMsg("");
        });
    }
  }, [positionId]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, setter: (text: string) => void) => {
    if (!e.target.files?.[0]) return;
    setLoading(true);
    setLoadingMsg("Parsing file...");
    const formData = new FormData();
    formData.append("file", e.target.files[0]);

    try {
      const res = await fetch("/api/parse", { method: "POST", body: formData });
      const data = await res.json();
      if (data.text) {
        setter(data.text);
      }
    } catch (err) {
      console.error(err);
      alert("Error parsing file. Please try pasting the text manually.");
    } finally {
      setLoading(false);
    }
  };

  const toggleTrait = (id: string) => {
    setSelectedTraits(prev => 
      prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
    );
  };

  const generatePaper = async () => {
    setLoading(true);
    setLoadingMsg("Connecting to AI...");

    const rotatingMsgs = [
      "Reading CV...",
      "Analyzing JD...",
      "Checking Calibration...",
      "Generating questions...",
      "Building rubrics...",
      "Almost there...",
    ];
    let msgIdx = 0;
    const interval = setInterval(() => {
      msgIdx = (msgIdx + 1) % rotatingMsgs.length;
      setLoadingMsg(rotatingMsgs[msgIdx]);
    }, 3000);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jdText,
          cvText,
          roleName,
          candidateName,
          duration,
          difficulty,
          includeCaseStudy,
          caseStudyMinutes: includeCaseStudy ? caseStudyMinutes : 0,
          domainTopics: domainTopics.split(",").map((t) => t.trim()).filter((t) => t),
          traits: selectedTraits,
          mixPreference,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Server error: ${res.status}`);
      }

      // Consume the SSE stream
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process complete SSE lines from the buffer
        const lines = buffer.split("\n");
        // Keep the last (potentially incomplete) line in the buffer
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;

          let event: any;
          try {
            event = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          if (event.type === "progress") {
            // UI is already rotating via interval — nothing extra needed
          } else if (event.type === "done") {
            clearInterval(interval);
            setLoadingMsg("Done! Redirecting...");
            router.push(`/interview/${event.interviewId}`);
            return;
          } else if (event.type === "error") {
            throw new Error(event.error ?? "Unknown generation error");
          }
        }
      }

      throw new Error("Stream ended without a done event");
    } catch (err: any) {
      clearInterval(interval);
      console.error(err);
      alert("Error generating paper: " + (err.message ?? err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Stepper */}
        <div className="flex items-center justify-between mb-8 relative">
          <div className="absolute top-1/2 left-0 w-full h-1 bg-slate-200 -z-10 -translate-y-1/2"></div>
          {["Upload", "Configure", "Review"].map((label, idx) => (
            <div key={label} className="flex flex-col items-center">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold shadow-sm transition-colors ${step > idx ? 'bg-primary text-white' : 'bg-white text-slate-400 border-2 border-slate-200'}`}>
                {idx + 1}
              </div>
              <span className={`mt-2 text-sm font-medium ${step > idx ? 'text-primary' : 'text-slate-500'}`}>{label}</span>
            </div>
          ))}
        </div>

        <Card className="shadow-xl border-t-4 border-t-primary">
          {step === 1 && (
            <>
              <CardHeader>
                <CardTitle className="text-3xl text-primary">Upload Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Existing Position Locked Banner */}
                {isExistingPosition && (
                  <div className="bg-teal-50 border border-teal-200 p-4 rounded-xl text-teal-800 flex items-start gap-3 shadow-sm mb-6">
                    <span className="text-xl">📋</span>
                    <div>
                      <strong className="block text-sm font-bold">Interviewing for Position: {positionTitle}</strong>
                      <span className="text-xs text-teal-600">The Job Description is locked and loaded. Please enter the candidate's name and CV to continue.</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label>{isExistingPosition ? "Role Name (Locked)" : "Role Name"}</Label>
                    <Input 
                      placeholder="e.g. Product Manager" 
                      value={roleName} 
                      onChange={e => !isExistingPosition && setRoleName(e.target.value)} 
                      disabled={isExistingPosition}
                      className={isExistingPosition ? "bg-slate-100 font-semibold text-slate-700 cursor-not-allowed" : ""}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Candidate Name</Label>
                    <Input placeholder="e.g. John Doe" value={candidateName} onChange={e => setCandidateName(e.target.value)} />
                  </div>
                </div>

                {/* Hide Job Description field if using existing position */}
                {!isExistingPosition ? (
                  <div className="space-y-4">
                    <h3 className="font-semibold text-lg border-b pb-2">Job Description</h3>
                    <div className="flex items-center gap-4">
                      <Input type="file" accept=".pdf,.docx" onChange={e => handleFileUpload(e, setJdText)} />
                      <span className="text-sm text-muted-foreground">OR Paste Text</span>
                    </div>
                    <textarea 
                      className="w-full min-h-[150px] p-3 border rounded-md text-sm focus:ring-2 focus:ring-primary/50 outline-none transition-all" 
                      placeholder="Paste JD here..."
                      value={jdText}
                      onChange={e => setJdText(e.target.value)}
                    />
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-500 font-mono max-h-24 overflow-y-auto">
                    <strong>JD loaded:</strong> {jdText.substring(0, 300)}...
                  </div>
                )}

                <div className="space-y-4">
                  <h3 className="font-semibold text-lg border-b pb-2">Candidate CV</h3>
                  <div className="flex items-center gap-4">
                    <Input type="file" accept=".pdf,.docx" onChange={e => handleFileUpload(e, setCvText)} />
                    <span className="text-sm text-muted-foreground">OR Paste Text</span>
                  </div>
                  <textarea 
                    className="w-full min-h-[150px] p-3 border rounded-md text-sm focus:ring-2 focus:ring-primary/50 outline-none transition-all" 
                    placeholder="Paste CV text here..."
                    value={cvText}
                    onChange={e => setCvText(e.target.value)}
                  />
                </div>

                <div className="flex justify-end pt-4">
                  <Button size="lg" onClick={() => setStep(2)} disabled={!jdText || !cvText || !roleName || !candidateName || loading}>
                    {loading ? loadingMsg : "Next: Configure"}
                  </Button>
                </div>
              </CardContent>
            </>
          )}

          {step === 2 && (
            <>
              <CardHeader>
                <CardTitle className="text-3xl text-primary">Configure Interview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-8">
                {hasExistingConfig && (
                  <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl text-sm flex items-start gap-3 shadow-sm mb-6">
                    <span className="text-xl">⚠️</span>
                    <div>
                      <strong className="block text-sm font-bold">Calibration Warning</strong>
                      <span>Settings pre-filled from this position to keep candidates comparable. Changing them may affect fair comparison across candidates.</span>
                    </div>
                  </div>
                )}
                {/* Duration & Difficulty */}
                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-2">
                    <Label className="text-base">Total Duration (Minutes)</Label>
                    <div className="flex items-center gap-4">
                      <input type="range" min="15" max="90" step="5" value={duration} onChange={e => setDuration(Number(e.target.value))} className="flex-1 accent-primary" />
                      <span className="font-bold text-lg w-12 text-center text-primary bg-primary/10 rounded-md py-1">{duration}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-base">Difficulty Level</Label>
                    <select value={difficulty} onChange={e => setDifficulty(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background">
                      <option>Junior</option>
                      <option>Mid</option>
                      <option>Senior</option>
                    </select>
                  </div>
                </div>

                {/* Case Study */}
                <div className="space-y-4 bg-slate-50 p-4 rounded-lg border">
                  <label className="flex items-center gap-3 font-semibold cursor-pointer">
                    <input type="checkbox" checked={includeCaseStudy} onChange={e => setIncludeCaseStudy(e.target.checked)} className="w-5 h-5 accent-primary rounded" />
                    Include Case Study Section?
                  </label>
                  {includeCaseStudy && (
                    <div className="ml-8 space-y-2">
                      <Label>Case Study Duration (Minutes)</Label>
                      <input type="number" min="5" max={Math.floor(duration * 0.5)} value={caseStudyMinutes} onChange={e => setCaseStudyMinutes(Number(e.target.value))} className="border p-2 rounded-md w-32" />
                      <p className="text-xs text-muted-foreground">Max 50% of total duration ({Math.floor(duration * 0.5)} mins)</p>
                    </div>
                  )}
                </div>

                {/* Domain Topics */}
                <div className="space-y-2">
                  <Label className="text-base">Domain Knowledge Topics (Comma separated)</Label>
                  <Input placeholder="e.g. React, System Design, Supply Chain Logistics" value={domainTopics} onChange={e => setDomainTopics(e.target.value)} />
                </div>

                {/* Traits */}
                <div className="space-y-4">
                  <Label className="text-base">Soft-Skill Traits to Test</Label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {TRAITS.map(trait => (
                      <label key={trait.id} className={`flex flex-col p-3 rounded-lg border-2 cursor-pointer transition-all hover:shadow-md ${selectedTraits.includes(trait.id) ? 'border-primary bg-primary/5' : 'border-transparent bg-slate-100 hover:bg-slate-200'}`}>
                        <div className="flex items-center gap-2 font-semibold">
                          <input type="checkbox" checked={selectedTraits.includes(trait.id)} onChange={() => toggleTrait(trait.id)} className="w-4 h-4 accent-primary" />
                          {trait.label}
                        </div>
                        <span className="text-xs text-muted-foreground mt-1 ml-6">{trait.desc}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Mix Preference */}
                <div className="space-y-4">
                  <Label className="text-base">Question Mix Preference</Label>
                  <div className="flex justify-between text-xs font-semibold text-muted-foreground px-1 mb-2">
                    <span>More Behavioral</span>
                    <span>Balanced</span>
                    <span>More Scenario</span>
                  </div>
                  <input type="range" min="0" max="2" step="1" value={mixPreference === "more behavioral" ? 0 : mixPreference === "balanced" ? 1 : 2} onChange={e => {
                    const val = Number(e.target.value);
                    setMixPreference(val === 0 ? "more behavioral" : val === 1 ? "balanced" : "more scenario-based");
                  }} className="w-full accent-primary" />
                </div>

                <div className="flex justify-between pt-4 border-t">
                  <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                  <Button size="lg" onClick={() => setStep(3)}>Next: Review</Button>
                </div>
              </CardContent>
            </>
          )}

          {step === 3 && (
            <>
              <CardHeader>
                <CardTitle className="text-3xl text-primary">Review & Generate</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-slate-50 p-6 rounded-lg border space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div><span className="font-semibold text-muted-foreground">Candidate:</span> {candidateName}</div>
                    <div><span className="font-semibold text-muted-foreground">Role:</span> {roleName}</div>
                    <div><span className="font-semibold text-muted-foreground">Duration:</span> {duration} mins</div>
                    <div><span className="font-semibold text-muted-foreground">Difficulty:</span> {difficulty}</div>
                    <div><span className="font-semibold text-muted-foreground">Case Study:</span> {includeCaseStudy ? `Yes (${caseStudyMinutes} mins)` : "No"}</div>
                    <div><span className="font-semibold text-muted-foreground">Mix:</span> {mixPreference}</div>
                  </div>
                  <div>
                    <span className="font-semibold text-muted-foreground">Traits:</span>
                    <div className="flex gap-2 flex-wrap mt-2">
                      {selectedTraits.length > 0 ? selectedTraits.map(t => (
                        <span key={t} className="bg-primary/10 text-primary px-2 py-1 rounded text-sm font-medium">{t}</span>
                      )) : <span className="text-sm">None selected</span>}
                    </div>
                  </div>
                  <div>
                    <span className="font-semibold text-muted-foreground">Domain Topics:</span>
                    <p className="text-sm mt-1">{domainTopics || "None specified"}</p>
                  </div>
                </div>

                {loading && (
                  <div className="flex flex-col items-center justify-center p-8 space-y-4 bg-primary/5 rounded-xl border border-primary/20">
                    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-lg font-semibold text-primary animate-pulse">{loadingMsg}</p>
                  </div>
                )}

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={() => setStep(2)} disabled={loading}>Back</Button>
                  <Button size="lg" className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg" onClick={generatePaper} disabled={loading}>
                    Generate Question Paper
                  </Button>
                </div>
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function NewInterviewPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    }>
      <NewInterviewForm />
    </Suspense>
  );
}
