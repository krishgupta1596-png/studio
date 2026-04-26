"use client";

import React, { useState } from 'react';
import { Navbar } from '@/components/SyntaxSense/Navbar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CodeBlock } from '@/components/SyntaxSense/CodeBlock';
import { analyzeAndCorrectCode, type AnalyzeAndCorrectCodeOutput } from '@/ai/flows/analyze-and-correct-code';
import { 
  AlertCircle, 
  CheckCircle2, 
  Info, 
  Lightbulb, 
  Loader2, 
  PlayCircle, 
  Terminal, 
  Zap, 
  BookOpen, 
  Languages, 
  Wand2, 
  GraduationCap,
  ListChecks,
  Sparkles
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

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

      <main className="flex-1 max-w-[1600px] mx-auto w-full p-4 lg:p-8">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 h-full">
          
          {/* Left Column: Input (Col 1-4) */}
          <div className="xl:col-span-4 space-y-6">
            <div className="space-y-2">
              <h1 className="text-3xl font-headline font-bold text-white leading-tight">
                Debug smarter, <span className="text-accent italic">not harder.</span>
              </h1>
              <p className="text-white/60 text-sm max-w-md">
                Paste your code and error below. Our AI tutor will break down the issue and help you learn.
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
                <Label htmlFor="code-input" className="text-xs font-headline uppercase tracking-wider text-white/40">Your Code</Label>
                <Textarea
                  id="code-input"
                  placeholder="Paste code here..."
                  className="min-h-[300px] font-code bg-white/5 border-white/10 text-white focus:ring-accent resize-none p-4"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="error-input" className="text-xs font-headline uppercase tracking-wider text-white/40">Error Message (Optional)</Label>
                <Textarea
                  id="error-input"
                  placeholder="Paste error message here..."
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
                    Analyzing...
                  </>
                ) : (
                  <>
                    Get Tutored
                    <Zap className="ml-2 h-4 w-4 fill-accent text-accent" />
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Right Column: Output Workspace (Col 5-12) */}
          <div className="xl:col-span-8 relative min-h-[600px]">
            {result ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-right-4 duration-500">
                
                {/* Language Info Panel (Left side of output area) */}
                <div className="lg:col-span-4 space-y-6">
                  <Card className="bg-white/5 border-white/10">
                    <CardHeader className="py-4 border-b border-white/5">
                      <CardTitle className="text-xs font-headline flex items-center gap-2 text-accent uppercase tracking-widest">
                        <Languages className="w-4 h-4" />
                        Language Info
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6 space-y-6">
                      <div>
                        <Badge variant="outline" className="mb-2 bg-accent/10 border-accent/20 text-accent">
                          {result.languageInfo.language}
                        </Badge>
                        <p className="text-xs text-white/70 leading-relaxed italic">
                          "{result.languageInfo.shortDescription}"
                        </p>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-[10px] font-headline uppercase tracking-wider text-white/40">Common Pitfalls</h4>
                        <ul className="space-y-2">
                          {result.languageInfo.commonErrors.map((err, i) => (
                            <li key={i} className="text-xs text-white/80 flex gap-2">
                              <span className="text-red-400">•</span> {err}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-[10px] font-headline uppercase tracking-wider text-white/40">Pro Tips</h4>
                        <ul className="space-y-2">
                          {result.languageInfo.basicTips.map((tip, i) => (
                            <li key={i} className="text-xs text-white/80 flex gap-2">
                              <span className="text-emerald-400">✔</span> {tip}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-[10px] font-headline uppercase tracking-wider text-white/40">Healthy Code Example</h4>
                        <pre className="p-3 bg-black/40 rounded border border-white/5 text-[10px] font-code text-blue-200">
                          {result.languageInfo.exampleSnippet}
                        </pre>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Debug & Fix Panel (Right side of output area) */}
                <div className="lg:col-span-8 space-y-6">
                  {/* Debug Window */}
                  <Card className="bg-white/5 border-white/10 overflow-hidden">
                    <CardHeader className="bg-white/5 border-b border-white/5 py-4">
                      <CardTitle className="text-xs font-headline flex items-center gap-2 text-white/90">
                        {result.debugInfo.identifiedError === "No error found" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-accent" />
                        )}
                        Debug Window
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6 space-y-4">
                      <h3 className="text-lg font-headline font-bold text-white">
                        {result.debugInfo.identifiedError}
                      </h3>
                      <div className="flex gap-4 p-4 rounded-xl bg-accent/5 border border-accent/10">
                        <Info className="w-5 h-5 text-accent shrink-0" />
                        <div className="space-y-2">
                          <p className="text-sm text-white/90">{result.debugInfo.explanation}</p>
                          <p className="text-xs text-white/50 border-t border-white/10 pt-2">
                            <span className="text-accent font-bold">Root Cause:</span> {result.debugInfo.whyItHappened}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Fix & Changes */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-headline uppercase tracking-wider text-white/40 flex items-center gap-2">
                        <Wand2 className="w-3 h-3" /> The Fixed Code
                      </h4>
                    </div>
                    <CodeBlock 
                      code={result.correctedCode} 
                      language={language.toLowerCase()} 
                    />
                  </div>

                  {/* Changes & Improvements Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                      <h4 className="text-[10px] font-headline uppercase tracking-wider text-white/40 flex items-center gap-2">
                        <ListChecks className="w-3 h-3 text-emerald-400" /> Changes Made
                      </h4>
                      <ul className="space-y-1.5">
                        {result.changesMade.map((change, i) => (
                          <li key={i} className="text-xs text-white/70 leading-tight">• {change}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                      <h4 className="text-[10px] font-headline uppercase tracking-wider text-white/40 flex items-center gap-2">
                        <Sparkles className="w-3 h-3 text-accent" /> Extra Improvements
                      </h4>
                      <ul className="space-y-1.5">
                        {result.extraImprovements.map((imp, i) => (
                          <li key={i} className="text-xs text-white/70 leading-tight">• {imp}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Learning Tip Footer */}
                  <div className="p-5 rounded-2xl bg-primary/10 border border-primary/20 flex gap-4 items-center">
                    <div className="p-3 bg-primary/20 rounded-full">
                      <GraduationCap className="w-6 h-6 text-accent" />
                    </div>
                    <div>
                      <h4 className="text-xs font-headline font-bold text-white uppercase tracking-wider">Teacher's Note</h4>
                      <p className="text-sm text-white/80 italic leading-relaxed">
                        "{result.learningTip}"
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full border-2 border-dashed border-white/5 rounded-2xl flex flex-col items-center justify-center text-center p-12 bg-white/[0.02]">
                <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
                  <Terminal className="w-10 h-10 text-white/20" />
                </div>
                <h3 className="text-xl font-headline font-bold text-white/40 mb-2">Analysis Workspace</h3>
                <p className="text-white/20 max-w-sm text-sm">
                  Ready to debug. Paste your code on the left to see detailed language info, error breakdowns, and optimized fixes.
                </p>
              </div>
            )}

            {isAnalyzing && (
              <div className="absolute inset-0 bg-background/60 backdrop-blur-md z-10 rounded-2xl flex items-center justify-center">
                <div className="bg-card border border-white/10 p-8 rounded-3xl shadow-2xl flex flex-col items-center gap-6">
                  <div className="relative">
                    <div className="w-16 h-16 border-4 border-accent border-t-transparent rounded-full animate-spin" />
                    <Zap className="absolute inset-0 m-auto w-6 h-6 text-accent animate-pulse" />
                  </div>
                  <div className="text-center">
                    <p className="text-white text-lg font-headline font-bold">Summoning the Tutor...</p>
                    <p className="text-white/40 text-xs mt-2">Checking syntax, pattern matching, and best practices</p>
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
            <a href="#" className="hover:text-accent transition-colors">Documentation</a>
            <a href="#" className="hover:text-accent transition-colors">Discord</a>
            <a href="#" className="hover:text-accent transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
