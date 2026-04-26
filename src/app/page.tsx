"use client";

import React, { useState } from 'react';
import { Navbar } from '@/components/SyntaxSense/Navbar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CodeBlock } from '@/components/SyntaxSense/CodeBlock';
import { analyzeAndCorrectCode, type AnalyzeAndCorrectCodeOutput } from '@/ai/flows/analyze-and-correct-code';
import { AlertCircle, CheckCircle2, Info, Lightbulb, Loader2, PlayCircle, Terminal, Zap } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const LANGUAGES = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'Ruby', 'Go', 'PHP', 'Swift'
];

export default function SyntaxSensePage() {
  const [language, setLanguage] = useState('JavaScript');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalyzeAndCorrectCodeOutput | null>(null);

  const handleAnalyze = async () => {
    if (!code.trim()) return;
    setIsAnalyzing(true);
    try {
      const output = await analyzeAndCorrectCode({
        language,
        code,
        error: error || 'No specific error message provided.'
      });
      setResult(output);
    } catch (err) {
      console.error(err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background selection:bg-accent/30">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto w-full p-4 lg:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">
          {/* Left Column: Input */}
          <div className="space-y-6">
            <div className="space-y-2">
              <h1 className="text-3xl font-headline font-bold text-white leading-tight">
                Debug smarter, <span className="text-accent italic">not harder.</span>
              </h1>
              <p className="text-white/60 text-sm max-w-md">
                Paste your problematic code and the error message. SyntaxSense's AI tutor will explain the issue and provide a fix.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="language-select" className="text-xs font-headline uppercase tracking-wider text-white/40">Programming Language</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger id="language-select" className="bg-white/5 border-white/10 text-white h-11">
                    <SelectValue placeholder="Select Language" />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-white/10 text-white">
                    {LANGUAGES.map((lang) => (
                      <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="code-input" className="text-xs font-headline uppercase tracking-wider text-white/40">Your Code</Label>
                  <span className="text-[10px] text-white/30 font-code">Paste snippet below</span>
                </div>
                <div className="relative group">
                   <Textarea
                    id="code-input"
                    placeholder="function hello() { console.log('oops' }"
                    className="min-h-[250px] font-code bg-white/5 border-white/10 text-white focus:ring-accent resize-none p-4"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                  <div className="absolute top-3 right-3 opacity-20 group-hover:opacity-100 transition-opacity">
                    <PlayCircle className="w-5 h-5 text-accent" />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="error-input" className="text-xs font-headline uppercase tracking-wider text-white/40">Error Message (Optional)</Label>
                <Textarea
                  id="error-input"
                  placeholder="ReferenceError: hello is not defined..."
                  className="min-h-[100px] font-code bg-white/5 border-white/10 text-white focus:ring-accent resize-none"
                  value={error}
                  onChange={(e) => setError(e.target.value)}
                />
              </div>

              <Button 
                onClick={handleAnalyze} 
                disabled={isAnalyzing || !code.trim()}
                className="w-full h-12 text-md font-headline font-bold bg-primary hover:bg-primary/80 text-white rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-[0.98]"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Analyzing Code...
                  </>
                ) : (
                  <>
                    Analyze & Fix My Code
                    <Zap className="ml-2 h-4 w-4 fill-accent text-accent" />
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Right Column: Output */}
          <div className="relative min-h-[400px]">
            {result ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                {/* Identification */}
                <Card className="bg-white/5 border-white/10 overflow-hidden">
                  <CardHeader className="bg-white/5 border-b border-white/5 py-4">
                    <CardTitle className="text-sm font-headline flex items-center gap-2 text-white/90">
                      {result.identifiedError === "No error found" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-accent" />
                      )}
                      Problem Identification
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <h3 className="text-lg font-headline font-bold text-white mb-2">
                      {result.identifiedError}
                    </h3>
                    <p className="text-white/70 leading-relaxed text-sm">
                      {result.explanation}
                    </p>
                  </CardContent>
                </Card>

                {/* Root Cause */}
                <div className="flex gap-4 p-5 rounded-xl bg-accent/5 border border-accent/20">
                  <div className="mt-1">
                    <Info className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h4 className="text-sm font-headline font-bold text-accent mb-1 uppercase tracking-wide">The Root Cause</h4>
                    <p className="text-white/80 text-sm leading-relaxed">
                      {result.whyItHappened}
                    </p>
                  </div>
                </div>

                {/* Corrected Code */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-headline uppercase tracking-wider text-white/40">The Fix</h4>
                    <span className="text-[10px] text-accent font-headline font-bold uppercase">Ready to copy</span>
                  </div>
                  <CodeBlock 
                    code={result.correctedCode} 
                    language={language.toLowerCase()} 
                  />
                </div>

                {/* Tips */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {result.tips.map((tip, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-white/5 border border-white/10 flex gap-3">
                      <div className="p-2 h-fit rounded-lg bg-amber-500/10">
                        <Lightbulb className="w-4 h-4 text-amber-400" />
                      </div>
                      <p className="text-xs text-white/70 leading-snug font-medium">
                        {tip}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-full border-2 border-dashed border-white/5 rounded-2xl flex flex-col items-center justify-center text-center p-12 bg-white/[0.02]">
                <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
                  <Terminal className="w-10 h-10 text-white/20" />
                </div>
                <h3 className="text-xl font-headline font-bold text-white/40 mb-2">Analysis Workspace</h3>
                <p className="text-white/20 max-w-xs text-sm">
                  Waiting for your code input. Results and explanations will appear here once you hit "Analyze".
                </p>
              </div>
            )}

            {isAnalyzing && (
              <div className="absolute inset-0 bg-background/40 backdrop-blur-[2px] z-10 rounded-2xl flex items-center justify-center">
                <div className="bg-card border border-white/10 p-6 rounded-2xl shadow-2xl flex flex-col items-center gap-4">
                  <div className="relative">
                    <div className="w-12 h-12 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                    <Zap className="absolute inset-0 m-auto w-5 h-5 text-accent animate-pulse" />
                  </div>
                  <div className="text-center">
                    <p className="text-white font-headline font-bold text-sm">Consulting AI Tutor...</p>
                    <p className="text-white/40 text-[10px] mt-1">Analyzing syntax and logic patterns</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="py-8 border-t border-white/5 bg-black/20">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-4 text-white/40 text-xs font-medium">
          <p>© 2024 SyntaxSense. Built for the next generation of developers.</p>
          <div className="flex gap-6">
            <a href="#" className="hover:text-accent transition-colors">Privacy</a>
            <a href="#" className="hover:text-accent transition-colors">Terms</a>
            <a href="#" className="hover:text-accent transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
