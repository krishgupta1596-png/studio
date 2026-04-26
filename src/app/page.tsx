"use client";

import React, { useState, useEffect } from 'react';
import { Navbar } from '@/components/SyntaxSense/Navbar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CodeBlock } from '@/components/SyntaxSense/CodeBlock';
import { analyzeAndCorrectCode, type AnalyzeAndCorrectCodeOutput } from '@/ai/flows/analyze-and-correct-code';
import { detectLanguage } from '@/ai/flows/detect-language';
import { cn } from '@/lib/utils';
import { 
  AlertCircle, 
  CheckCircle2, 
  Info, 
  Loader2, 
  Terminal, 
  Zap, 
  Languages, 
  Wand2, 
  GraduationCap,
  ChevronRight,
  History,
  SearchCode,
  Clock,
  Download,
  FileJson,
  Bug
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { 
  useUser, 
  useFirestore, 
  useCollection, 
  useMemoFirebase, 
  setDocumentNonBlocking, 
  initiateAnonymousSignIn,
  useAuth
} from '@/firebase';
import { collection, query, orderBy, limit, DocumentData, doc } from 'firebase/firestore';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';

const LANGUAGES = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'Ruby', 'Go', 'PHP', 'Swift', 'HTML', 'CSS', 'SQL', 'Rust', 'C'
];

export default function SyntaxSensePage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const auth = useAuth();
  const { toast } = useToast();

  const [language, setLanguage] = useState('JavaScript');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [result, setResult] = useState<AnalyzeAndCorrectCodeOutput | null>(null);

  // Firestore History
  const historyQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(
      collection(firestore, 'users', user.uid, 'debuggingSessions'),
      orderBy('timestamp', 'desc'),
      limit(20)
    );
  }, [firestore, user]);

  const { data: history } = useCollection<DocumentData>(historyQuery);

  useEffect(() => {
    if (!isUserLoading && !user && auth) {
      initiateAnonymousSignIn(auth);
    }
  }, [user, isUserLoading, auth]);

  const handleAnalyze = async () => {
    if (!code.trim()) return;
    setIsAnalyzing(true);
    try {
      const output = await analyzeAndCorrectCode({
        language,
        code,
        error: error || 'No specific error message provided.',
        output: '' // Standard output is empty by default in this simulation
      });
      setResult(output);

      // Save to Firestore if user is authenticated
      if (user && firestore) {
        const sessionRef = collection(firestore, 'users', user.uid, 'debuggingSessions');
        const newDocRef = doc(sessionRef);
        setDocumentNonBlocking(newDocRef, {
          ownerId: user.uid,
          id: newDocRef.id,
          timestamp: new Date().toISOString(),
          language: language,
          submittedCode: code,
          submittedError: error || 'No specific error',
          identifiedError: output.execution_analysis.error_type,
          explanation: output.execution_analysis.explanation,
          correctedCode: output.fixed_code,
          tips: output.language_info.tips,
        }, { merge: true });
      }
    } catch (err) {
      console.error(err);
      toast({
        variant: "destructive",
        title: "Analysis Failed",
        description: "The AI tutor couldn't process your code. Please try again."
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDetectLanguage = async () => {
    if (!code.trim()) return;
    setIsDetecting(true);
    try {
      const { language: detected, confidence } = await detectLanguage({ code });
      const matched = LANGUAGES.find(l => l.toLowerCase() === detected.toLowerCase());
      if (matched) setLanguage(matched);
      else setLanguage(detected);

      toast({
        title: `Language Detected: ${detected}`,
        description: `Confidence Level: ${confidence}`,
      });
    } catch (err) {
      console.error(err);
      toast({
        variant: "destructive",
        title: "Detection Error",
        description: "Failed to identify the programming language automatically."
      });
    } finally {
      setIsDetecting(false);
    }
  };

  const handleDownloadResult = () => {
    if (!result) return;
    const dataStr = JSON.stringify(result, null, 4);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `syntaxsense_analysis_${new Date().getTime()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Workspace Exported",
      description: "Your analysis result has been saved as a JSON file.",
    });
  };

  const loadSession = (session: any) => {
    setLanguage(session.language);
    setCode(session.submittedCode);
    setError(session.submittedError);
    setResult({
      language_info: {
        language: session.language,
        description: "Historical session loaded.",
        common_errors: [],
        tips: session.tips || [],
      },
      execution_analysis: {
        status: 'runtime_error',
        error_type: session.identifiedError,
        explanation: session.explanation,
        why: "Loaded from history."
      },
      fixed_code: session.correctedCode,
      changes_made: [],
      improvements: [],
      learning_tip: "Reviewing a previous session can help reinforce what you've learned."
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background selection:bg-accent/30 text-foreground">
      <Navbar />

      <main className="flex-1 max-w-[1800px] mx-auto w-full p-4 lg:p-6 overflow-hidden h-[calc(100vh-64px)]">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 h-full">
          
          {/* LEFT PANEL: Language Info */}
          <aside className="xl:col-span-3 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-headline font-bold text-white/40 uppercase tracking-widest flex items-center gap-2">
                <Languages className="w-4 h-4" />
                Language Context
              </h2>
              {result && (
                <Badge variant="outline" className="bg-accent/10 border-accent/20 text-accent">
                  {result.language_info.language}
                </Badge>
              )}
            </div>

            {result ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-500">
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                  <h3 className="text-xs font-headline font-bold text-white uppercase tracking-wider">Description</h3>
                  <p className="text-xs text-white/60 leading-relaxed italic">
                    "{result.language_info.description}"
                  </p>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-headline font-bold text-white/40 uppercase tracking-wider">Common Pitfalls</h3>
                  <div className="space-y-2">
                    {result.language_info.common_errors.map((err, i) => (
                      <div key={i} className="flex gap-3 p-3 rounded-lg bg-destructive/5 border border-destructive/10 text-xs text-white/80">
                        <span className="text-destructive font-bold">!</span>
                        {err}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-headline font-bold text-white/40 uppercase tracking-wider">Beginner Tips</h3>
                  <ul className="space-y-2">
                    {result.language_info.tips.map((tip, i) => (
                      <li key={i} className="text-xs text-white/70 flex gap-2 items-start">
                        <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="h-40 border-2 border-dashed border-white/5 rounded-2xl flex items-center justify-center p-6 text-center">
                <p className="text-white/20 text-xs">Run analysis to load language-specific insights and tips.</p>
              </div>
            )}

            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" className="w-full justify-start gap-2 border-white/5 bg-white/5 hover:bg-white/10 text-white/60 text-xs">
                  <History className="w-4 h-4" />
                  View Debugging History
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[350px] bg-card border-white/10 p-0">
                <SheetHeader className="p-6 border-b border-white/5">
                  <SheetTitle className="text-white flex items-center gap-2">
                    <Clock className="w-5 h-5 text-accent" />
                    Session History
                  </SheetTitle>
                </SheetHeader>
                <ScrollArea className="h-[calc(100vh-80px)]">
                  <div className="p-4 space-y-3">
                    {history && history.length > 0 ? (
                      history.map((session) => (
                        <Card 
                          key={session.id} 
                          className="bg-white/5 border-white/10 cursor-pointer hover:bg-white/10 transition-colors"
                          onClick={() => loadSession(session)}
                        >
                          <CardContent className="p-4 space-y-2">
                            <div className="flex justify-between items-center">
                              <Badge className="bg-primary/20 text-accent border-none">{session.language}</Badge>
                              <span className="text-[10px] text-white/20">
                                {new Date(session.timestamp).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-xs text-white/70 line-clamp-2 font-code">
                              {session.submittedCode}
                            </p>
                          </CardContent>
                        </Card>
                      ))
                    ) : (
                      <div className="text-center py-20 text-white/20 space-y-2">
                        <History className="w-10 h-10 mx-auto opacity-10" />
                        <p className="text-xs">No previous sessions found.</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </SheetContent>
            </Sheet>
          </aside>

          {/* CENTER PANEL: Code Editor */}
          <section className="xl:col-span-5 flex flex-col gap-4">
             <div className="flex items-center justify-between bg-white/5 p-2 rounded-t-xl border-x border-t border-white/10">
                <div className="flex items-center gap-2">
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger className="w-[140px] h-8 bg-transparent border-none text-white focus:ring-0">
                      <SelectValue placeholder="Language" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-white/10 text-white">
                      {LANGUAGES.map((lang) => (
                        <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-7 text-[10px] text-white/40 hover:text-accent gap-1.5 px-2"
                    onClick={handleDetectLanguage}
                    disabled={isDetecting || !code.trim()}
                  >
                    {isDetecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <SearchCode className="w-3 h-3" />}
                    Detect
                  </Button>
                  <div className="h-4 w-px bg-white/10" />
                  <span className="text-[10px] font-headline text-white/30 uppercase tracking-widest">Editor</span>
                </div>
                <div className="flex gap-1.5 px-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/20" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500/20" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/20" />
                </div>
             </div>
             
             <div className="flex-1 min-0 flex flex-col gap-4">
                <Textarea
                  placeholder="// Paste your problematic code here..."
                  className="flex-1 font-code bg-white/[0.03] border-white/10 text-white focus:ring-accent resize-none p-6 text-sm leading-relaxed rounded-b-xl focus-visible:ring-1"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />

                <div className="space-y-2">
                  <Label className="text-[10px] font-headline uppercase tracking-widest text-white/30 ml-1">Simulated Error / Console Output</Label>
                  <Textarea
                    placeholder="Paste the error message you received (optional)..."
                    className="h-24 font-code bg-white/[0.03] border-white/10 text-white focus:ring-accent resize-none text-xs"
                    value={error}
                    onChange={(e) => setError(e.target.value)}
                  />
                </div>

                <Button 
                  onClick={handleAnalyze} 
                  disabled={isAnalyzing || !code.trim()}
                  className="w-full h-14 text-lg font-headline font-bold bg-primary hover:bg-primary/80 text-white rounded-2xl shadow-xl shadow-primary/20 transition-all active:scale-[0.98]"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                      Deconstructing Logic...
                    </>
                  ) : (
                    <>
                      Start AI Tutoring
                      <Zap className="ml-2 h-5 w-5 fill-accent text-accent" />
                    </>
                  )}
                </Button>
             </div>
          </section>

          {/* RIGHT PANEL: Output */}
          <aside className="xl:col-span-4 flex flex-col gap-4 overflow-y-auto pr-2 custom-scrollbar">
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-[10px] font-headline font-bold text-white/40 uppercase tracking-widest flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5" />
                  Run Output
                </h2>
                {result && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 text-[9px] text-white/30 hover:text-accent gap-1"
                    onClick={handleDownloadResult}
                  >
                    <Download className="w-3 h-3" />
                    Export
                  </Button>
                )}
              </div>
              <div className="bg-black/60 border border-white/10 rounded-xl p-4 font-code text-xs min-h-[100px] overflow-hidden">
                <div className="flex items-center gap-2 text-white/20 mb-2 border-b border-white/5 pb-2">
                  <ChevronRight className="w-3 h-3" />
                  <span>bash — syntaxsense-runtime</span>
                </div>
                <div className="space-y-1">
                  {error ? (
                    <div className="text-red-400">
                      <span className="text-red-500 font-bold mr-2">ERROR:</span>
                      {error}
                    </div>
                  ) : code ? (
                    <div className="text-white/40 italic">Waiting for analysis to identify runtime faults...</div>
                  ) : (
                    <div className="text-white/20">System idle. Input code to begin.</div>
                  )}
                </div>
              </div>
            </div>

            {result ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500 pb-8">
                {/* AI Debug Explanation */}
                <Card className="bg-white/5 border-white/10 shadow-none">
                  <CardHeader className="py-3 border-b border-white/5 bg-white/5">
                    <div className="flex justify-between items-center">
                      <CardTitle className="text-[10px] font-headline flex items-center gap-2 text-accent uppercase tracking-widest">
                        <Bug className="w-3.5 h-3.5" />
                        AI Debug Analysis
                      </CardTitle>
                      <Badge variant="outline" className={cn(
                        "text-[9px] uppercase tracking-tighter",
                        result.execution_analysis.status === 'success' ? "text-emerald-400 border-emerald-400/20" : "text-accent border-accent/20"
                      )}>
                        {result.execution_analysis.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-5 space-y-4">
                    <div>
                      <h4 className="text-sm font-headline font-bold text-white mb-2 flex items-center gap-2">
                        {result.execution_analysis.status === "success" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-accent" />
                        )}
                        {result.execution_analysis.error_type}
                      </h4>
                      <p className="text-xs text-white/70 leading-relaxed">
                        {result.execution_analysis.explanation}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-accent/5 border border-accent/10">
                      <h5 className="text-[9px] font-headline font-bold text-accent uppercase tracking-widest mb-1">Root Cause</h5>
                      <p className="text-[11px] text-white/50">{result.execution_analysis.why}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Fixed Code Section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[10px] font-headline font-bold text-white/40 uppercase tracking-widest flex items-center gap-2">
                      <Wand2 className="w-3.5 h-3.5 text-accent" />
                      Corrected Version
                    </h2>
                  </div>
                  <CodeBlock 
                    code={result.fixed_code} 
                    language={language.toLowerCase()} 
                    className="bg-accent/5 border-accent/20"
                  />
                </div>

                <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20 flex gap-4 items-start">
                  <div className="p-2 bg-primary/20 rounded-lg shrink-0">
                    <GraduationCap className="w-5 h-5 text-accent" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-[10px] font-headline font-bold text-white uppercase tracking-wider">Teacher's Note</h4>
                    <p className="text-xs text-white/80 italic leading-relaxed">
                      "{result.learning_tip}"
                    </p>
                  </div>
                </div>

                {result.changes_made.length > 0 && (
                  <div className="grid grid-cols-1 gap-4">
                    <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                      <h4 className="text-[10px] font-headline font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                        <FileJson className="w-3.5 h-3.5" /> Changes Applied
                      </h4>
                      <ul className="space-y-1.5">
                        {result.changes_made.map((change, i) => (
                          <li key={i} className="text-xs text-white/60 flex items-start gap-2">
                            <span className="text-emerald-400 mt-1">•</span>
                            {change}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-white/5 rounded-2xl bg-white/[0.01]">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                  <History className="w-8 h-8 text-white/10" />
                </div>
                <h3 className="text-sm font-headline font-bold text-white/30 uppercase tracking-widest mb-2">Awaiting Diagnostic</h3>
                <p className="text-white/20 text-xs max-w-[200px]">
                  Submit your code to see the identified error, the fix, and tutor notes here.
                </p>
              </div>
            )}
          </aside>

        </div>
      </main>

      <footer className="py-4 border-t border-white/5 bg-black/20 shrink-0">
        <div className="max-w-[1800px] mx-auto px-6 flex justify-between items-center text-white/30 text-[10px] font-medium uppercase tracking-widest">
          <p>© 2024 SyntaxSense // Expert Multi-Language Coding Assistant</p>
          <div className="flex gap-6">
            <a href="#" className="hover:text-accent transition-colors">Documentation</a>
            <a href="#" className="hover:text-accent transition-colors">Privacy</a>
            <a href="#" className="hover:text-accent transition-colors">Github</a>
          </div>
        </div>
      </footer>

      {(isAnalyzing || isDetecting) && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-[100] flex items-center justify-center">
          <div className="bg-card border border-white/10 p-10 rounded-[2.5rem] shadow-2xl flex flex-col items-center gap-6 max-w-sm w-full">
            <div className="relative">
              <div className="w-20 h-20 border-4 border-accent border-t-transparent rounded-full animate-spin" />
              {isDetecting ? (
                <SearchCode className="absolute inset-0 m-auto w-8 h-8 text-accent animate-pulse" />
              ) : (
                <Zap className="absolute inset-0 m-auto w-8 h-8 text-accent animate-pulse" />
              )}
            </div>
            <div className="text-center">
              <p className="text-white text-xl font-headline font-bold">
                {isDetecting ? 'Detecting Language...' : 'Summoning Tutor...'}
              </p>
              <p className="text-white/40 text-xs mt-3 leading-relaxed">
                {isDetecting 
                  ? 'Analyzing syntax patterns and keyword signatures...' 
                  : 'Performing expert cross-referencing and logic deconstruction.'}
              </p>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.1);
        }
      `}</style>
    </div>
  );
}
