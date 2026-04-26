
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
  Settings,
  MoreVertical,
  X,
  FileText,
  ChevronDown,
  ChevronRight,
  Monitor
} from 'lucide-react';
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
  const [isExplorerOpen, setIsExplorerOpen] = useState(true);

  const historyQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(
      collection(firestore, 'users', user.uid, 'debuggingSessions'),
      orderBy('timestamp', 'desc'),
      limit(15)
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
      
      {/* Activity Bar & Main Workspace */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Activity Bar (VS Code left side) */}
        <aside className="w-12 bg-[#333333] flex flex-col items-center py-4 gap-4 border-r border-[#2b2b2b] shrink-0">
          <div 
            className={cn(
              "p-2 cursor-pointer transition-colors", 
              isExplorerOpen ? "text-white bg-[#444444] border-l-2 border-[#007acc]" : "text-[#858585] hover:text-white"
            )}
            onClick={() => setIsExplorerOpen(!isExplorerOpen)}
          >
            <FileCode className="w-6 h-6" />
          </div>
          <SearchCode className="w-6 h-6 text-[#858585] hover:text-white cursor-pointer" />
          <History className="w-6 h-6 text-[#858585] hover:text-white cursor-pointer" />
          <div className="mt-auto flex flex-col gap-4 mb-4">
            <Settings className="w-6 h-6 text-[#858585] hover:text-white cursor-pointer" />
          </div>
        </aside>

        {/* Sidebar (Explorer / Language Info) */}
        <aside className={cn(
          "bg-[#252526] border-r border-[#2b2b2b] flex flex-col transition-all duration-300 overflow-hidden",
          isExplorerOpen ? "w-64" : "w-0 border-none"
        )}>
          <div className="h-9 flex items-center px-4 text-[11px] uppercase tracking-wider font-bold text-[#bbbbbb] justify-between shrink-0">
            Explorer
            <div className="flex items-center gap-1">
              <MoreVertical className="w-4 h-4 cursor-pointer hover:text-white" />
              <X 
                className="w-4 h-4 cursor-pointer hover:text-white" 
                onClick={() => setIsExplorerOpen(false)} 
              />
            </div>
          </div>
          
          <ScrollArea className="flex-1">
            <div className="py-2">
              <div className="flex items-center px-2 py-1 gap-1 text-[#cccccc] text-[11px] font-bold bg-[#37373d]/50">
                <ChevronDown className="w-4 h-4" />
                LANGUAGE CONTEXT
              </div>
              
              <div className="px-4 py-4 space-y-6">
                {result ? (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-[#858585] uppercase">Language</h4>
                      <p className="text-sm text-[#007acc] font-bold">{result.language_info.language}</p>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-[#858585] uppercase">Description</h4>
                      <p className="text-[11px] leading-relaxed text-[#cccccc] italic">{result.language_info.description}</p>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-bold text-[#858585] uppercase">Key Tips</h4>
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
                    Run analysis to see language specific insights.
                  </div>
                )}
              </div>

              <div className="flex items-center px-2 py-1 gap-1 text-[#cccccc] text-[11px] font-bold mt-4 bg-[#37373d]/50">
                <ChevronDown className="w-4 h-4" />
                SESSIONS
              </div>
              <div className="px-2 py-2 space-y-0.5">
                {history?.map((session) => (
                  <div 
                    key={session.id}
                    onClick={() => loadSession(session)}
                    className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#2a2d2e] cursor-pointer group"
                  >
                    <FileText className="w-4 h-4 text-[#858585] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#cccccc] truncate">index.{session.language.toLowerCase().substring(0,2)}</p>
                      <p className="text-[9px] text-[#858585]">{new Date(session.timestamp).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </ScrollArea>
        </aside>

        {/* Main Editor & Terminal Window */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e]">
          {/* Tabs */}
          <div className="h-9 bg-[#252526] flex items-center border-b border-[#1e1e1e]">
            <div className="h-full bg-[#1e1e1e] px-4 flex items-center gap-2 border-r border-[#2b2b2b] min-w-[120px]">
              <FileCode className="w-4 h-4 text-[#007acc]" />
              <span className="text-[11px] text-[#cccccc] truncate">index.{language.toLowerCase().substring(0,3)}</span>
              <X className="w-3 h-3 ml-2 text-[#858585] hover:text-white cursor-pointer" />
            </div>
          </div>

          {/* Breadcrumbs */}
          <div className="h-6 flex items-center px-4 text-[11px] text-[#858585] gap-2 border-b border-[#2b2b2b] bg-[#1e1e1e]">
            src <ChevronRight className="w-3 h-3" /> <span className="text-[#cccccc]">index.{language.toLowerCase()}</span>
          </div>

          {/* Editor Area */}
          <div className="flex-1 relative flex flex-col overflow-hidden">
            <div className="flex-1 flex overflow-hidden">
              <div className="w-12 bg-[#1e1e1e] border-r border-[#2b2b2b] flex flex-col py-2 items-center text-[11px] text-[#858585] font-code select-none">
                {[...Array(50)].map((_, i) => (
                  <div key={i} className="h-5 leading-5">{i + 1}</div>
                ))}
              </div>
              <Textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="// Paste code here..."
                className="flex-1 bg-transparent border-none text-[#d4d4d4] font-code text-[13px] p-2 resize-none focus-visible:ring-0 rounded-none leading-5 placeholder:text-[#555]"
              />
            </div>
            
            {/* Editor Action Bar */}
            <div className="absolute top-4 right-8 flex gap-2 z-10">
               <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger className="w-[110px] h-7 bg-[#252526] border-[#333] text-[10px] text-[#cccccc] rounded-none focus:ring-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#252526] border-[#333] text-[#cccccc]">
                  {LANGUAGES.map(lang => (
                    <SelectItem key={lang} value={lang} className="text-[10px]">{lang}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button 
                size="sm" 
                variant="outline" 
                className="h-7 bg-[#252526] border-[#333] text-[10px] text-[#cccccc] hover:bg-[#333] rounded-none gap-1.5"
                onClick={handleDetectLanguage}
                disabled={isDetecting}
              >
                {isDetecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <SearchCode className="w-3 h-3" />}
                DETECT
              </Button>

              <Button 
                size="sm" 
                className="h-7 bg-[#007acc] hover:bg-[#0062a3] text-white text-[10px] font-bold rounded-none gap-1.5 px-3"
                onClick={handleAnalyze}
                disabled={isAnalyzing}
              >
                {isAnalyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current" />}
                DIAGNOSTIC
              </Button>
            </div>
          </div>

          {/* Bottom Terminal Area */}
          <div className="h-64 border-t border-[#2b2b2b] flex flex-col bg-[#1e1e1e]">
             <div className="h-9 flex items-center px-4 border-b border-[#2b2b2b] gap-6">
                <div className="text-[11px] font-bold text-white border-b-2 border-[#007acc] h-full flex items-center px-1 cursor-pointer">TERMINAL</div>
                <div className="text-[11px] font-bold text-[#858585] h-full flex items-center px-1 cursor-pointer hover:text-white">OUTPUT</div>
                <div className="text-[11px] font-bold text-[#858585] h-full flex items-center px-1 cursor-pointer hover:text-white">DEBUG CONSOLE</div>
             </div>
             
             <div className="flex-1 flex flex-col p-4 font-code text-[12px] overflow-y-auto custom-scrollbar">
                <div className="flex items-center gap-2 text-[#858585] mb-2">
                  <Terminal className="w-3 h-3" />
                  <span>bash — node v18.1.0</span>
                </div>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <span className="text-[#007acc] shrink-0">$</span>
                    <Textarea 
                      value={errorInput}
                      onChange={(e) => setErrorInput(e.target.value)}
                      placeholder="Paste your error message here..."
                      className="bg-transparent border-none p-0 text-[#f14c4c] min-h-[100px] focus-visible:ring-0 resize-none font-code text-[12px] placeholder:text-[#555]"
                    />
                  </div>
                  {!errorInput && !result && (
                    <div className="text-[#858585] italic opacity-50 ml-5">Waiting for error input or code diagnostic...</div>
                  )}
                  {result && !errorInput && (
                    <div className="text-[#89d185] ml-5">✓ Diagnostic run complete. Check AI panel for analysis.</div>
                  )}
                </div>
             </div>
          </div>
        </main>

        {/* Right Panel: AI Results */}
        <aside className={cn(
          "bg-[#252526] border-l border-[#2b2b2b] flex flex-col transition-all duration-300 overflow-hidden shrink-0",
          result ? "w-[450px]" : "w-0 border-none"
        )}>
          <div className="h-9 flex items-center px-4 text-[11px] uppercase tracking-wider font-bold text-[#bbbbbb] justify-between border-b border-[#2b2b2b] shrink-0">
            <span className="flex items-center gap-2"><Bug className="w-4 h-4 text-[#007acc]" /> AI DIAGNOSTIC</span>
            <X 
              className="w-4 h-4 cursor-pointer hover:text-white" 
              onClick={() => setResult(null)} 
            />
          </div>

          {result && (
            <ScrollArea className="flex-1">
              <div className="p-4 space-y-6">
                {/* Error Status */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className={cn(
                      "text-[9px] uppercase tracking-widest rounded-none",
                      result.execution_analysis.status === 'success' ? "text-[#89d185] border-[#89d185]/30" : "text-[#f14c4c] border-[#f14c4c]/30"
                    )}>
                      {result.execution_analysis.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <h4 className="text-[13px] font-bold text-[#d4d4d4]">
                    {result.execution_analysis.error_type}
                  </h4>
                  <p className="text-[12px] leading-relaxed text-[#cccccc] bg-[#1e1e1e] p-3 border border-[#333]">
                    {result.execution_analysis.explanation}
                  </p>
                </div>

                {/* Root Cause */}
                <div className="space-y-2">
                  <h5 className="text-[10px] font-bold text-[#858585] uppercase">Root Cause</h5>
                  <p className="text-[11px] text-[#cccccc] italic border-l-2 border-[#007acc] pl-3 py-1">
                    {result.execution_analysis.why}
                  </p>
                </div>

                {/* Fixed Code */}
                <div className="space-y-2">
                  <h5 className="text-[10px] font-bold text-[#858585] uppercase">Fixed Code</h5>
                  <CodeBlock 
                    code={result.fixed_code} 
                    language={language.toLowerCase()} 
                    className="bg-[#1e1e1e] border-[#333] shadow-none"
                  />
                </div>

                {/* Changes */}
                <div className="space-y-2">
                  <h5 className="text-[10px] font-bold text-[#858585] uppercase">Changes Made</h5>
                  <ul className="space-y-1">
                    {result.changes_made.map((c, i) => (
                      <li key={i} className="text-[11px] text-[#cccccc] flex gap-2">
                        <span className="text-[#89d185]">+</span> {c}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Learning Tip */}
                <div className="p-4 bg-[#007acc]/10 border border-[#007acc]/20">
                   <h5 className="text-[10px] font-bold text-[#007acc] uppercase mb-1 flex items-center gap-2">
                     <BookOpen className="w-3.5 h-3.5" /> LEARNING TIP
                   </h5>
                   <p className="text-[11px] text-[#cccccc] leading-relaxed italic">"{result.learning_tip}"</p>
                </div>
              </div>
            </ScrollArea>
          )}
        </aside>
      </div>

      {/* Status Bar */}
      <footer className="h-6 bg-[#007acc] flex items-center px-3 text-[11px] text-white justify-between shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 hover:bg-white/10 px-1 cursor-pointer">
            <Monitor className="w-3.5 h-3.5" />
            <span>AI Tutor: Ready</span>
          </div>
          <div className="flex items-center gap-1.5 hover:bg-white/10 px-1 cursor-pointer">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>0 Errors</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hover:bg-white/10 px-1 cursor-pointer">UTF-8</div>
          <div className="hover:bg-white/10 px-1 cursor-pointer font-bold">{language}</div>
        </div>
      </footer>

      {/* Loading Overlay */}
      {(isAnalyzing || isDetecting) && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px] z-[100] flex items-center justify-center">
           <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 text-[#007acc] animate-spin" />
              <span className="text-[11px] font-bold text-white uppercase tracking-[0.2em] animate-pulse">
                {isDetecting ? 'Detecting Language...' : 'Analyzing Logic...'}
              </span>
           </div>
        </div>
      )}

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar { width: 10px; height: 10px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #1e1e1e; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #333; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #444; }
        textarea { caret-color: #007acc; }
        ::selection { background-color: #264f78; }
      `}</style>
    </div>
  );
}
