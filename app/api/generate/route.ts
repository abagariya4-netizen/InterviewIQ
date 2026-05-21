import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]/route";
import fs from 'fs';
import path from 'path';
import prisma from '@/lib/db';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
      candidateName
    } = body;

    // Load master prompt
    const promptPath = path.join(process.cwd(), 'prompts', 'master_llm_prompt.txt');
    let masterPrompt = fs.readFileSync(promptPath, 'utf8');

    // Check for Calibration Anchor for this role
    let calibrationAnchor = "None";
    const previousInterview = await prisma.interview.findFirst({
      where: { role: roleName, isCalibrationAnchor: true }
    });

    if (previousInterview) {
      calibrationAnchor = JSON.stringify(previousInterview.questionPaper);
    }

    // Replace variables
    masterPrompt = masterPrompt
      .replace('{{JD_TEXT}}', jdText)
      .replace('{{CV_TEXT}}', cvText)
      .replace('{{DURATION}}', duration.toString())
      .replace('{{DIFFICULTY}}', difficulty)
      .replace('{{INCLUDE_CASE_STUDY}}', includeCaseStudy.toString())
      .replace('{{CASE_STUDY_MINUTES}}', caseStudyMinutes?.toString() || "0")
      .replace('{{DOMAIN_TOPICS}}', domainTopics.join(', '))
      .replace('{{TRAITS}}', traits.join(', '))
      .replace('{{MIX_PREFERENCE}}', mixPreference)
      .replace('{{CALIBRATION_ANCHOR}}', calibrationAnchor);

    const message = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 4000,
      temperature: 0.2,
      system: "You are an AI that strictly outputs ONLY raw JSON without any markdown formatting.",
      messages: [
        {
          role: 'user',
          content: masterPrompt
        }
      ]
    });

    let rawOutput = "";
    if (message.content[0].type === 'text') {
      rawOutput = message.content[0].text;
    }

    // Attempt to parse JSON safely
    const jsonStart = rawOutput.indexOf('{');
    const jsonEnd = rawOutput.lastIndexOf('}');
    
    if (jsonStart === -1 || jsonEnd === -1) {
      throw new Error("Invalid output format from LLM");
    }

    const jsonString = rawOutput.substring(jsonStart, jsonEnd + 1);
    const parsedData = JSON.parse(jsonString);

    // Save to DB
    const savedInterview = await prisma.interview.create({
      data: {
        candidateName: parsedData.candidateName || candidateName,
        role: parsedData.role || roleName,
        duration: parsedData.totalDurationMinutes || duration,
        difficulty: difficulty,
        questionPaper: parsedData,
        isCalibrationAnchor: !previousInterview, // If it's the first one, it becomes the anchor
        userId: session.user?.email || null,
      }
    });

    return NextResponse.json({ success: true, data: savedInterview });
  } catch (error: any) {
    console.error("LLM Generation Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
