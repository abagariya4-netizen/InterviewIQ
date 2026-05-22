import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import fs from "fs";
import path from "path";
import prisma from "@/lib/db";

// Vercel safety net – respected on Pro/paid tier; streaming is what saves us on Hobby
export const maxDuration = 60;

function extractJSON(text: string) {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```json\s*/i, "").replace(/^```\s*/i, "");
  cleaned = cleaned.replace(/```\s*$/i, "");
  return cleaned.trim();
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const body = await req.json();
  const {
    jdText,
    cvText,
    duration,
    difficulty,
    includeCaseStudy,
    caseStudyMinutes,
    domainTopics,
    traits,
    mixPreference,
    roleName,
    candidateName,
  } = body;

  // ---------- DB pre-work (fast – no LLM yet) ----------
  const normalizedTitle = roleName.trim().toLowerCase();
  const allPositions = await prisma.position.findMany();
  let position = allPositions.find(
    (p) => p.title.trim().toLowerCase() === normalizedTitle
  );

  const dbUser = await prisma.user.findUnique({
    where: { email: session.user?.email || "" },
  });

  if (!position) {
    position = await prisma.position.create({
      data: {
        title: roleName,
        jdText: jdText,
        status: "OPEN",
        createdById: dbUser?.id || null,
      },
    });
  }

  const positionIdToUse = position.id;

  let calibrationAnchor = "None";
  const previousInterview = await prisma.interview.findFirst({
    where: { positionId: positionIdToUse, isCalibrationAnchor: true },
  });
  if (previousInterview) {
    calibrationAnchor = JSON.stringify(
      JSON.parse(previousInterview.questionPaper)
    );
  }

  // ---------- Build prompt ----------
  const promptPath = path.join(
    process.cwd(),
    "prompts",
    "master_llm_prompt.txt"
  );
  let masterPrompt = fs.readFileSync(promptPath, "utf8");
  masterPrompt = masterPrompt
    .replace("{{JD_TEXT}}", jdText)
    .replace("{{CV_TEXT}}", cvText)
    .replace("{{DURATION}}", duration.toString())
    .replace("{{DIFFICULTY}}", difficulty)
    .replace("{{INCLUDE_CASE_STUDY}}", includeCaseStudy.toString())
    .replace("{{CASE_STUDY_MINUTES}}", caseStudyMinutes?.toString() || "0")
    .replace("{{DOMAIN_TOPICS}}", domainTopics.join(", "))
    .replace("{{TRAITS}}", traits.join(", "))
    .replace("{{MIX_PREFERENCE}}", mixPreference)
    .replace("{{CALIBRATION_ANCHOR}}", calibrationAnchor);

  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    return new Response(
      JSON.stringify({ error: "GEMINI_API_KEY is not set" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // ---------- Call Gemini streaming SSE endpoint ----------
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=${geminiApiKey}`;

  const geminiRes = await fetch(geminiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: "You are an AI that strictly outputs ONLY raw JSON without any markdown formatting.",
          },
        ],
      },
      contents: [{ parts: [{ text: masterPrompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.7,
        maxOutputTokens: 32768,
      },
    }),
  });

  if (!geminiRes.ok || !geminiRes.body) {
    const errText = await geminiRes.text();
    return new Response(
      JSON.stringify({ error: `Gemini API Error: ${errText}` }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // ---------- Return a ReadableStream to the client ----------
  // We pipe Gemini's SSE chunks through, accumulate the full text
  // server-side, then save to DB and send a final "done" JSON event.
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  let accumulatedText = "";
  const geminiReader = geminiRes.body.getReader();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        while (true) {
          const { done, value } = await geminiReader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          // Each SSE chunk may contain multiple "data: {...}" lines
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr || jsonStr === "[DONE]") continue;
            try {
              const parsed = JSON.parse(jsonStr);
              const textPart =
                parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
              if (textPart) {
                accumulatedText += textPart;
                // Send a heartbeat progress event so the browser knows we're alive
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: "progress" })}\n\n`)
                );
              }
            } catch {
              // Ignore partial / malformed SSE lines
            }
          }
        }

        // ---------- Full response received – parse & save ----------
        const cleanedOutput = extractJSON(accumulatedText);
        let parsedData: any;
        try {
          parsedData = JSON.parse(cleanedOutput);
        } catch (e: any) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "error",
                error: "Invalid JSON from LLM: " + e.message,
              })}\n\n`
            )
          );
          controller.close();
          return;
        }

        // Determine maxScore
        let totalQuestions = 0;
        if (parsedData.sections && Array.isArray(parsedData.sections)) {
          parsedData.sections.forEach((section: any) => {
            if (section.questions && Array.isArray(section.questions)) {
              totalQuestions += section.questions.length;
            }
          });
        }
        if (totalQuestions === 0) totalQuestions = 6;
        const maxScore = 60;

        const savedInterview = await prisma.interview.create({
          data: {
            candidateName: parsedData.candidateName || candidateName,
            role: parsedData.role || roleName,
            duration: parsedData.totalDurationMinutes || duration,
            difficulty: difficulty,
            questionPaper: JSON.stringify(parsedData),
            isCalibrationAnchor: !previousInterview,
            userId: session.user?.email || null,
            positionId: positionIdToUse,
            maxScore: maxScore,
            scoringStatus: "PENDING",
          },
        });

        // Save configuration to the Position if it's the first candidate (defaultDuration is null)
        const currentPosition = await prisma.position.findUnique({
          where: { id: positionIdToUse },
        });
        if (currentPosition && currentPosition.defaultDuration === null) {
          await prisma.position.update({
            where: { id: positionIdToUse },
            data: {
              defaultDuration: duration,
              includeCaseStudy: includeCaseStudy,
              domainTopics: Array.isArray(domainTopics) ? domainTopics.join(", ") : domainTopics || "",
              softSkillTraits: Array.isArray(traits) ? JSON.stringify(traits) : traits || "[]",
              difficultyLevel: difficulty,
            },
          });
        }

        // Send final "done" event with the interview ID so the client can redirect
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "done",
              interviewId: savedInterview.id,
            })}\n\n`
          )
        );
        controller.close();
      } catch (err: any) {
        console.error("Streaming generation error:", err);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "error", error: err.message })}\n\n`
          )
        );
        controller.close();
      }
    },
    cancel() {
      geminiReader.cancel();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // Disable proxy buffering (nginx / Vercel edge)
    },
  });
}
