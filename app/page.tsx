import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24 bg-gradient-to-b from-white to-blue-50">
      <div className="z-10 w-full max-w-5xl items-center justify-center font-mono text-sm flex flex-col gap-8 text-center">
        <h1 className="text-6xl font-bold text-primary tracking-tight">InterviewIQ</h1>
        <p className="text-xl text-slate-600 max-w-2xl">
          AI-powered, tailored, and bias-free interview question generation for <b>The Sleep Company</b>. 
          Conduct fair and rigorous interviews with standardized scoring rubrics.
        </p>
        <div className="flex gap-4 mt-8">
          <Link href="/api/auth/signin">
            <Button size="lg" className="bg-primary hover:bg-primary/90 text-white rounded-full px-8 py-6 text-lg font-semibold shadow-lg hover:shadow-xl transition-all">
              Sign In to Continue
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
