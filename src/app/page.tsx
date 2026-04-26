"use client";

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CodeBlock } from '@/components/SyntaxSense/CodeBlock';
import { analyzeAndCorrectCode, type AnalyzeAndCorrectCodeOutput } from '@/ai/flows/analyze-and-correct-code';
import { detectLanguage } from '@/ai/flows/detect-language';
import { cn } from '@/lib/utils';
import { 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  Terminal, 
  Play, 
  SearchCode,
  Clock,
  Download,
  FileCode,
  Bug,
  BookOpen,
  History,
  Info,
  ChevronDown,
  ChevronRight,
  Settings,
  MoreVertical,
  X,
  FileText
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
  const [errorInput, setErrorInput] = useState('');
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
        error: errorInput || 'No specific error message provided.',
        output: ''
      });
      setResult(output);

      if (user && firestore) {
        const sessionRef = collection(firestore, 'users', user.uid, 'debuggingSessions');
        const newDocRef = doc(sessionRef);
        setDocumentNonBlocking(newDocRef, {
          ownerId: user.uid,
          id: newDocRef.id,
          timestamp: new Date().toISOString(),
          language: language,
          submittedCode: code,
          submittedError: errorInput || 'No specific error',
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
    setErrorInput(session.submittedError);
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
    <div className="flex h-screen w-full flex-col bg-[#1e1e1e] text-[#d4d4d4] overflow-hidden select-none">
      
      {/* Activity Bar (VS Code left side) */}
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-12 bg-[#333333] flex flex-col items-center py-4 gap-4 border-r border-[#2b2b2b]">
          <div className="p-2 text-white bg-[#444444] rounded cursor-pointer">
            <FileCode className="w-5 h-5" />
          </div>
          <SearchCode className="w-5 h-5 text-[#858585] hover:text-white cursor-pointer" />
          <History className="w-5 h-5 text-[#858585] hover:text-white cursor-pointer" />
          <div className="mt-auto flex flex-col gap-4">
            <Settings className="w-5 h-5 text-[#858585] hover:text-white cursor-pointer" />
          </div>
        </aside>

        {/* Sidebar (Explorer / Language Info) */}
        <aside className="w-64 bg-[#252526] border-r border-[#2b2b2b] flex flex-col">
          <div className="h-9 flex items-center px-4 text-[11px] uppercase tracking-wider font-bold text-[#bbbbbb] justify-between">
            Explorer
            <MoreVertical className="w-4 h-4" />
          </div>
          
          <ScrollArea className="flex-1">
            <div className="py-2">
              <div className="flex items-center px-2 py-1 gap-1 text-[#cccccc] text-xs font-bold bg-[#37373d]/50">
                <ChevronDown className="w-4 h-4" />
                LANGUAGE CONTEXT
              </div>
              
              <div className="px-4 py-4 space-y-6">
                {result ? (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-[#858585] uppercase">Language</h4>
                      <p className="text-xs text-[#007acc] font-bold">{result.language_info.language}</p>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-[#858585] uppercase">Description</h4>
                      <p className="text-[11px] leading-relaxed text-[#cccccc] italic">{result.language_info.description}</p>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-bold text-[#858585] uppercase">Tips</h4>
                      <ul className="space-y-1.5">
                        {result.language_info.tips.map((tip, i) => (
                          <li key={i} className="text-[11px] text-[#cccccc] flex gap-2">
                            <span className="text-[#007acc]">•</span>
                            {tip}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-[#858585] text-center py-10 px-4 border border-dashed border-[#333] rounded">
                    Analysis required to load context.
                  </div>
                )}
              </div>

              <div className="flex items-center px-2 py-1 gap-1 text-[#cccccc] text-xs font-bold mt-4 bg-[#37373d]/50">
                <ChevronDown className="w-4 h-4" />
                HISTORY
              </div>
              <div className="px-2 py-2 space-y-1">
                {history?.map((session) => (
                  <div 
                    key={session.id}
                    onClick={() => loadSession(session)}
                    className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#2a2d2e] cursor-pointer group"
                  >
                    <FileText className="w-4 h-4 text-[#858585] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-[#cccccc] truncate">{session.language}</p>
                      <p className="text-[10px] text-[#858585]">{new Date(session.timestamp).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </ScrollArea>
        </aside>

        {/* Main Editor Window */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e]">
          {/* Tabs */}
          <div className="h-9 bg-[#252526] flex items-center overflow-x-auto border-b border-[#1e1e1e] scrollbar-hide">
            <div className="h-full bg-[#1e1e1e] px-4 flex items-center gap-2 border-r border-[#2b2b2b] min-w-[120px]">
              <FileCode className="w-4 h-4 text-[#007acc]" />
              <span className="text-xs text-[#cccccc] truncate">index.{language.toLowerCase().substring(0,2)}</span>
              <X className="w-3 h-3 ml-2 text-[#858585] hover:text-white cursor-pointer" />
            </div>
            <div className="h-full px-4 flex items-center gap-2 border-r border-[#2b2b2b] opacity-50 min-w-[120px]">
              <FileText className="w-4 h-4 text-[#cccccc]" />
              <span className="text-xs text-[#cccccc]">readme.md</span>
            </div>
          </div>

          {/* Breadcrumbs */}
          <div className="h-6 flex items-center px-4 text-[11px] text-[#858585] gap-2 border-b border-[#2b2b2b]">
            src <ChevronRight className="w-3 h-3" /> main <ChevronRight className="w-3 h-3" /> <span className="text-[#cccccc]">index.{language.toLowerCase()}</span>
          </div>

          {/* Editor Area */}
          <div className="flex-1 relative flex flex-col">
            <div className="flex-1 flex overflow-hidden">
              <div className="w-12 bg-[#1e1e1e] border-r border-[#333] flex flex-col py-2 items-center text-[11px] text-[#858585] font-code">
                {[...Array(50)].map((_, i) => (
                  <div key={i} className="h-5 leading-5">{i + 1}</div>
                ))}
              </div>
              <Textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="// Start coding here..."
                className="flex-1 bg-transparent border-none text-[#d4d4d4] font-code text-sm p-2 resize-none focus-visible:ring-0 rounded-none leading-5"
              />
            </div>
            
            {/* Action Bar */}
            <div className="absolute top-4 right-8 flex gap-2">
               <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger className="w-[120px] h-7 bg-[#252526] border-[#333] text-[11px] text-[#cccccc] rounded-none focus:ring-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#252526] border-[#333] text-[#cccccc]">
                  {LANGUAGES.map(lang => (
                    <SelectItem key={lang} value={lang} className="text-[11px]">{lang}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button 
                size="sm" 
                variant="outline" 
                className="h-7 bg-[#252526] border-[#333] text-[11px] text-[#cccccc] hover:bg-[#333] rounded-none gap-1.5"
                onClick={handleDetectLanguage}
                disabled={isDetecting}
              >
                {isDetecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <SearchCode className="w-3 h-3" />}
                DETECT
              </Button>

              <Button 
                size="sm" 
                className="h-7 bg-[#007acc] hover:bg-[#0062a3] text-white text-[11px] font-bold rounded-none gap-1.5 px-4"
                onClick={handleAnalyze}
                disabled={isAnalyzing}
              >
                {isAnalyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current" />}
                RUN DIAGNOSTIC
              </Button>
            </div>
          </div>

          {/* Terminal / Output (Bottom) */}
          <div className="h-64 border-t border-[#2b2b2b] flex flex-col bg-[#1e1e1e]">
             <div className="h-9 flex items-center px-4 border-b border-[#2b2b2b] gap-6">
                <div className="text-[11px] font-bold text-white border-b-2 border-[#007acc] h-full flex items-center px-1 cursor-pointer">TERMINAL</div>
                <div className="text-[11px] font-bold text-[#858585] h-full flex items-center px-1 cursor-pointer hover:text-white">OUTPUT</div>
                <div className="text-[11px] font-bold text-[#858585] h-full flex items-center px-1 cursor-pointer hover:text-white">DEBUG CONSOLE</div>
                {result && (
                   <Button 
                    variant="ghost" 
                    size="sm" 
                    className="ml-auto h-6 text-[9px] text-[#858585] hover:text-white gap-1"
                    onClick={handleDownloadResult}
                  >
                    <Download className="w-3 h-3" />
                    EXPORT WORKSPACE
                  </Button>
                )}
             </div>
             
             <div className="flex-1 flex overflow-hidden">
                <div className="w-full flex">
                   {/* Simulated Console */}
                   <div className="flex-1 p-4 font-code text-xs overflow-y-auto custom-scrollbar">
                      <div className="flex gap-2 text-[#858585] mb-2 border-b border-[#333] pb-1">
                        <Terminal className="w-3 h-3" />
                        <span>bash — node v18.1.0</span>
                      </div>
                      <div className="space-y-1">
                        <div className="text-[#007acc]">$ node index.{language.toLowerCase().substring(0,2)}</div>
                        {errorInput ? (
                          <div className="text-[#f14c4c] mt-1 whitespace-pre-wrap">
                            <span className="font-bold">Error:</span> {errorInput}
                          </div>
                        ) : result ? (
                          <div className="text-[#89d185]">Process exited with code 0. Analysis complete.</div>
                        ) : (
                          <div className="text-[#858585] italic">Ready for debugging...</div>
                        )}
                      </div>
                   </div>

                   {/* AI Analysis View (Inside Terminal Area) */}
                   {result && (
                     <div className="w-[450px] border-l border-[#2b2b2b] bg-[#252526] flex flex-col overflow-hidden">
                        <div className="h-8 flex items-center px-4 bg-[#37373d]/30 border-b border-[#2b2b2b] text-[10px] font-bold text-[#858585] uppercase tracking-wider">
                          <Bug className="w-3 h-3 mr-2" /> AI Diagnostic
                        </div>
                        <ScrollArea className="flex-1">
                          <div className="p-4 space-y-4">
                            <div className="space-y-2">
                              <Badge variant="outline" className={cn(
                                "text-[9px] uppercase tracking-tighter rounded-sm",
                                result.execution_analysis.status === 'success' ? "text-[#89d185] border-[#89d185]/20" : "text-[#f14c4c] border-[#f14c4c]/20"
                              )}>
                                {result.execution_analysis.status.replace('_', ' ')}
                              </Badge>
                              <h4 className="text-sm font-bold text-[#d4d4d4] flex items-center gap-2">
                                {result.execution_analysis.error_type}
                              </h4>
                              <p className="text-[11px] leading-relaxed text-[#cccccc]">{result.execution_analysis.explanation}</p>
                            </div>
                            
                            <div className="p-3 bg-[#1e1e1e] border border-[#333] rounded">
                               <h5 className="text-[9px] font-bold text-[#858585] uppercase mb-1">Root Cause</h5>
                               <p className="text-[10px] text-[#cccccc] italic">{result.execution_analysis.why}</p>
                            </div>

                            <div className="space-y-1">
                              <h5 className="text-[9px] font-bold text-[#858585] uppercase">Changes Made</h5>
                              <ul className="space-y-1">
                                {result.changes_made.map((c, i) => (
                                  <li key={i} className="text-[10px] text-[#cccccc] flex gap-2">
                                    <span className="text-[#89d185]">+</span> {c}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </ScrollArea>
                     </div>
                   )}
                </div>
             </div>
          </div>
        </main>

        {/* Right Panel: Fixed Code (Optional) */}
        {result && (
          <aside className="w-96 bg-[#252526] border-l border-[#2b2b2b] flex flex-col">
            <div className="h-9 flex items-center px-4 text-[11px] uppercase tracking-wider font-bold text-[#bbbbbb] justify-between border-b border-[#2b2b2b]">
              Corrected Code
              <CheckCircle2 className="w-4 h-4 text-[#89d185]" />
            </div>
            <ScrollArea className="flex-1">
              <div className="p-4 space-y-4">
                <CodeBlock 
                  code={result.fixed_code} 
                  language={language.toLowerCase()} 
                  className="bg-[#1e1e1e] border-[#333] shadow-none"
                />
                
                <div className="p-4 bg-[#007acc]/10 border border-[#007acc]/20 rounded-lg">
                   <h5 className="text-[10px] font-bold text-[#007acc] uppercase mb-1 flex items-center gap-2">
                     <BookOpen className="w-3.5 h-3.5" /> Learning Tip
                   </h5>
                   <p className="text-[11px] text-[#cccccc] leading-relaxed italic">"{result.learning_tip}"</p>
                </div>
              </div>
            </ScrollArea>
          </aside>
        )}
      </div>

      {/* Status Bar */}
      <footer className="h-6 bg-[#007acc] flex items-center px-3 text-[11px] text-white justify-between shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 hover:bg-white/10 px-1 cursor-pointer">
            <SearchCode className="w-3 h-3" />
            <span>AI Ready</span>
          </div>
          <div className="flex items-center gap-1.5 hover:bg-white/10 px-1 cursor-pointer">
            <CheckCircle2 className="w-3 h-3" />
            <span>0 Errors</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hover:bg-white/10 px-1 cursor-pointer">Ln 1, Col 1</div>
          <div className="hover:bg-white/10 px-1 cursor-pointer">Spaces: 2</div>
          <div className="hover:bg-white/10 px-1 cursor-pointer">UTF-8</div>
          <div className="hover:bg-white/10 px-1 cursor-pointer font-bold">{language}</div>
        </div>
      </footer>

      {/* Loading Overlays */}
      {(isAnalyzing || isDetecting) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-[1px] z-[100] flex items-center justify-center">
           <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 text-[#007acc] animate-spin" />
              <span className="text-xs font-bold text-white uppercase tracking-widest animate-pulse">
                {isDetecting ? 'Detecting Language...' : 'Analyzing Logic...'}
              </span>
           </div>
        </div>
      )}

      <style jsx global>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        ::selection {
          background-color: rgba(0, 122, 204, 0.3);
        }
        textarea {
          caret-color: #007acc;
        }
      `}</style>
    </div>
  );
}