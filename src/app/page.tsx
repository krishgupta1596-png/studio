"use client";

import React, { useState, useEffect, useCallback } from 'react';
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
  Monitor,
  Sparkles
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
  const [isManualLanguage, setIsManualLanguage] = useState(false);

  // History logic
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

  // Auto-detection logic (debounced - increased to 5s to save quota)
  useEffect(() => {
    if (!code.trim() || code.length < 15 || isManualLanguage) return;

    const timeoutId = setTimeout(async () => {
      setIsDetecting(true);
      try {
        const { language: detected } = await detectLanguage({ code });
        const matched = LANGUAGES.find(l => l.toLowerCase() === detected.toLowerCase());
        if (matched && matched !== language) {
          setLanguage(matched);
        }
      } catch (err: any) {
        // Silent fail for background detection, but handle quota explicitly if needed
        if (err.message?.includes('429')) {
          console.warn('Auto-detect quota hit. Waiting...');
        }
      } finally {
        setIsDetecting(false);
      }
    }, 5000); 

    return () => clearTimeout(timeoutId);
  }, [code, isManualLanguage, language]);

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
    } catch (err: any) {
      console.error(err);
      const isQuotaError = err.message?.includes('429') || err.message?.includes('quota');
      toast({
        variant: "destructive",
        title: isQuotaError ? "Quota Limit Reached" : "Analysis Failed",
        description: isQuotaError 
          ? "The AI tutor is busy. Please wait a few seconds before trying again." 
          : "The AI tutor couldn't process your code. Please try again."
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLanguageChange = (value: string) => {
    setLanguage(value);
    setIsManualLanguage(true);
    // Reset manual flag after 30 seconds of no selection changes
    setTimeout(() => setIsManualLanguage(false), 30000);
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

  const downloadSession = () => {
    if (!result) return;
    const data = JSON.stringify(result, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `debug-session-${language.toLowerCase()}-${Date.now()}.json`;
    link.click();
  };

  return (
    <div className="flex h-screen w-full flex-col bg-[#1e1e1e] text-[#d4d4d4] overflow-hidden select-none font-body">
      
      {/* Activity Bar & Main Workspace */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Activity Bar */}
        <aside className="w-12 bg-[#333333] flex flex-col items-center py-4 gap-4 border-r border-[#2b2b2b] shrink-0 z-50">
          <div 
            className={cn(
              "p-2 cursor-pointer transition-all duration-200 hover:text-white", 
              isExplorerOpen ? "text-white bg-[#444444] border-l-2 border-[#007acc]" : "text-[#858585]"
            )}
            onClick={() => setIsExplorerOpen(!isExplorerOpen)}
          >
            <FileCode className="w-6 h-6" />
          </div>
          <SearchCode className="w-6 h-6 text-[#858585] hover:text-white cursor-pointer transition-colors" />
          <History className="w-6 h-6 text-[#858585] hover:text-white cursor-pointer transition-colors" />
          <div className="mt-auto flex flex-col gap-4 mb-4">
            <Settings className="w-6 h-6 text-[#858585] hover:text-white cursor-pointer transition-colors" />
          </div>
        </aside>

        {/* Sidebar (Explorer) */}
        <aside className={cn(
          "bg-[#252526] border-r border-[#2b2b2b] flex flex-col transition-all duration-300 ease-in-out overflow-hidden z-40",
          isExplorerOpen ? "w-64 opacity-100" : "w-0 opacity-0 border-none"
        )}>
          <div className="h-9 flex items-center px-4 text-[11px] uppercase tracking-wider font-bold text-[#bbbbbb] justify-between shrink-0 bg-[#252526]">
            Explorer
            <div className="flex items-center gap-1">
              <MoreVertical className="w-4 h-4 cursor-pointer hover:text-white transition-colors" />
              <X 
                className="w-4 h-4 cursor-pointer hover:text-white transition-colors" 
                onClick={() => setIsExplorerOpen(false)} 
              />
            </div>
          </div>
          
          <ScrollArea className="flex-1">
            <div className="py-2">
              <div className="flex items-center px-2 py-1 gap-1 text-[#cccccc] text-[11px] font-bold bg-[#37373d]/50">
                <ChevronDown className="w-4 h-4" />
                LEARNING CONTEXT
              </div>
              
              <div className="px-4 py-4 space-y-6">
                {result ? (
                  <div className="space-y-4 animate-in fade-in slide-in-from-left-2 duration-300">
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
                    Run a diagnostic to unlock context.
                  </div>
                )}
              </div>

              <div className="flex items-center px-2 py-1 gap-1 text-[#cccccc] text-[11px] font-bold mt-4 bg-[#37373d]/50">
                <ChevronDown className="w-4 h-4" />
                RECENT SESSIONS
              </div>
              <div className="px-2 py-2 space-y-0.5">
                {history?.map((session) => (
                  <div 
                    key={session.id}
                    onClick={() => loadSession(session)}
                    className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#2a2d2e] cursor-pointer group transition-colors"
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
        <main className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e] relative">
          {/* Tabs */}
          <div className="h-9 bg-[#252526] flex items-center border-b border-[#1e1e1e]">
            <div className="h-full bg-[#1e1e1e] px-4 flex items-center gap-2 border-r border-[#2b2b2b] min-w-[120px]">
              <FileCode className="w-4 h-4 text-[#007acc]" />
              <span className="text-[11px] text-[#cccccc] truncate">main.{language.toLowerCase().substring(0,2)}</span>
              <X className="w-3 h-3 ml-2 text-[#858585] hover:text-white cursor-pointer transition-colors" />
            </div>
            {isDetecting && (
               <div className="flex items-center gap-2 px-4 text-[10px] text-[#007acc] font-bold animate-pulse">
                 <Sparkles className="w-3 h-3" />
                 AUTO-DETECTING...
               </div>
            )}
          </div>

          {/* Breadcrumbs */}
          <div className="h-6 flex items-center px-4 text-[11px] text-[#858585] gap-2 border-b border-[#2b2b2b] bg-[#1e1e1e]">
            workspace <ChevronRight className="w-3 h-3" /> <span className="text-[#cccccc]">main.{language.toLowerCase()}</span>
          </div>

          {/* Editor Area */}
          <div className="flex-1 relative flex flex-col overflow-hidden">
            <div className="flex-1 flex overflow-hidden">
              <div className="w-12 bg-[#1e1e1e] border-r border-[#2b2b2b] flex flex-col py-2 items-center text-[11px] text-[#858585] font-code select-none opacity-50">
                {[...Array(50)].map((_, i) => (
                  <div key={i} className="h-5 leading-5">{i + 1}</div>
                ))}
              </div>
              <Textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="// Type or paste your code here..."
                className="flex-1 bg-transparent border-none text-[#d4d4d4] font-code text-[14px] p-2 resize-none focus-visible:ring-0 rounded-none leading-relaxed placeholder:text-[#444] custom-scrollbar"
              />
            </div>
            
            {/* Action Bar Floating */}
            <div className="absolute top-4 right-8 flex gap-3 z-10">
               <Select value={language} onValueChange={handleLanguageChange}>
                <SelectTrigger className="w-[120px] h-8 bg-[#252526] border-[#333] text-[11px] text-[#cccccc] rounded-md focus:ring-0 hover:border-[#007acc] transition-all">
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
                className="h-8 bg-[#007acc] hover:bg-[#0062a3] text-white text-[11px] font-bold rounded-md gap-2 px-4 shadow-lg transition-all"
                onClick={handleAnalyze}
                disabled={isAnalyzing || !code.trim()}
              >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                DIAGNOSTIC
              </Button>
            </div>
          </div>

          {/* Bottom Terminal Area */}
          <div className="h-64 border-t border-[#2b2b2b] flex flex-col bg-[#1e1e1e]">
             <div className="h-9 flex items-center px-4 border-b border-[#2b2b2b] gap-6">
                <div className="text-[11px] font-bold text-white border-b-2 border-[#007acc] h-full flex items-center px-1">TERMINAL</div>
                <div className="text-[11px] font-bold text-[#858585] h-full flex items-center px-1 cursor-pointer hover:text-white transition-colors">OUTPUT</div>
                <div className="text-[11px] font-bold text-[#858585] h-full flex items-center px-1 cursor-pointer hover:text-white transition-colors">DEBUG</div>
                
                <div className="ml-auto flex items-center gap-3">
                   {result && (
                     <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-6 text-[10px] text-[#858585] hover:text-white gap-1 px-1"
                        onClick={downloadSession}
                     >
                       <Download className="w-3 h-3" />
                       EXPORT
                     </Button>
                   )}
                   <X className="w-4 h-4 text-[#858585] cursor-pointer hover:text-white transition-colors" onClick={() => setErrorInput('')} />
                </div>
             </div>
             
             <div className="flex-1 flex flex-col p-4 font-code text-[12px] overflow-y-auto custom-scrollbar">
                <div className="flex items-center gap-2 text-[#858585] mb-2 opacity-60">
                  <Terminal className="w-3 h-3" />
                  <span>bash — node v18.1.0</span>
                </div>
                <div className="space-y-2">
                  <div className="flex gap-2 group">
                    <span className="text-[#007acc] shrink-0 font-bold">$</span>
                    <Textarea 
                      value={errorInput}
                      onChange={(e) => setErrorInput(e.target.value)}
                      placeholder="Paste your error message here..."
                      className="bg-transparent border-none p-0 text-[#f14c4c] min-h-[120px] focus-visible:ring-0 resize-none font-code text-[12px] placeholder:text-[#444] leading-relaxed"
                    />
                  </div>
                  {!errorInput && !result && !isAnalyzing && (
                    <div className="text-[#555] italic ml-5 animate-pulse">Ready for error input...</div>
                  )}
                  {result && !isAnalyzing && (
                    <div className="text-[#89d185] ml-5 flex items-center gap-2 animate-in fade-in">
                      <CheckCircle2 className="w-3 h-3" />
                      Diagnostic complete. Analysis available in the right panel.
                    </div>
                  )}
                </div>
             </div>
          </div>
        </main>

        {/* Right Panel: AI Results */}
        <aside className={cn(
          "bg-[#252526] border-l border-[#2b2b2b] flex flex-col transition-all duration-300 ease-in-out overflow-hidden shrink-0 z-40",
          result ? "w-[450px] opacity-100" : "w-0 opacity-0 border-none"
        )}>
          <div className="h-9 flex items-center px-4 text-[11px] uppercase tracking-wider font-bold text-[#bbbbbb] justify-between border-b border-[#2b2b2b] shrink-0 bg-[#252526]">
            <span className="flex items-center gap-2"><Bug className="w-4 h-4 text-[#007acc]" /> AI DEBUGGER</span>
            <X 
              className="w-4 h-4 cursor-pointer hover:text-white transition-colors" 
              onClick={() => setResult(null)} 
            />
          </div>

          {result && (
            <ScrollArea className="flex-1">
              <div className="p-5 space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                {/* Error Status */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className={cn(
                      "text-[9px] uppercase tracking-[0.2em] rounded-md px-2 py-0.5",
                      result.execution_analysis.status === 'success' ? "text-[#89d185] border-[#89d185]/30 bg-[#89d185]/5" : "text-[#f14c4c] border-[#f14c4c]/30 bg-[#f14c4c]/5"
                    )}>
                      {result.execution_analysis.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <h4 className="text-[15px] font-bold text-white tracking-tight">
                    {result.execution_analysis.error_type}
                  </h4>
                  <div className="text-[12px] leading-relaxed text-[#cccccc] bg-[#1e1e1e] p-4 border border-[#333] rounded-md shadow-inner">
                    {result.execution_analysis.explanation}
                  </div>
                </div>

                {/* Root Cause */}
                <div className="space-y-3">
                  <h5 className="text-[10px] font-bold text-[#858585] uppercase tracking-widest">The "Why"</h5>
                  <p className="text-[12px] text-[#cccccc] italic border-l-2 border-[#007acc] pl-4 py-1 leading-relaxed">
                    {result.execution_analysis.why}
                  </p>
                </div>

                {/* Fixed Code */}
                <div className="space-y-3">
                  <h5 className="text-[10px] font-bold text-[#858585] uppercase tracking-widest">Correction</h5>
                  <CodeBlock 
                    code={result.fixed_code} 
                    language={language.toLowerCase()} 
                    className="bg-[#1e1e1e] border-[#333] shadow-lg rounded-md overflow-hidden"
                  />
                </div>

                {/* Changes List */}
                <div className="space-y-3">
                  <h5 className="text-[10px] font-bold text-[#858585] uppercase tracking-widest">Changes Log</h5>
                  <ul className="space-y-2">
                    {result.changes_made.map((c, i) => (
                      <li key={i} className="text-[11px] text-[#cccccc] flex gap-3 items-start">
                        <span className="text-[#89d185] font-bold mt-0.5">+</span> 
                        <span className="leading-tight">{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Learning Tip */}
                <div className="p-5 bg-[#007acc]/10 border border-[#007acc]/20 rounded-lg relative overflow-hidden group">
                   <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition-opacity">
                      <BookOpen className="w-12 h-12 text-[#007acc]" />
                   </div>
                   <h5 className="text-[10px] font-bold text-[#007acc] uppercase mb-2 flex items-center gap-2">
                     <Sparkles className="w-3.5 h-3.5" /> TUTOR ADVICE
                   </h5>
                   <p className="text-[12px] text-[#cccccc] leading-relaxed italic relative z-10">"{result.learning_tip}"</p>
                </div>
              </div>
            </ScrollArea>
          )}
        </aside>
      </div>

      {/* Status Bar */}
      <footer className="h-6 bg-[#007acc] flex items-center px-3 text-[11px] text-white justify-between shrink-0 z-50">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 hover:bg-white/10 px-2 h-full cursor-pointer transition-colors">
            <Monitor className="w-3.5 h-3.5" />
            <span>AI Tutor: {isAnalyzing ? 'Analyzing...' : 'Ready'}</span>
          </div>
          <div className="flex items-center gap-1.5 hover:bg-white/10 px-2 h-full cursor-pointer transition-colors">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>No issues found</span>
          </div>
        </div>
        <div className="flex items-center gap-4 h-full">
          <div className="hover:bg-white/10 px-2 h-full flex items-center cursor-pointer transition-colors">UTF-8</div>
          <div className="hover:bg-white/10 px-2 h-full flex items-center cursor-pointer transition-colors font-bold">{language}</div>
        </div>
      </footer>

      {/* Loading Overlay */}
      {isAnalyzing && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[100] flex items-center justify-center transition-all duration-300">
           <div className="flex flex-col items-center gap-4 animate-in zoom-in-95 duration-200">
              <div className="relative">
                <Loader2 className="w-12 h-12 text-[#007acc] animate-spin" />
                <Sparkles className="w-4 h-4 text-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              </div>
              <span className="text-[12px] font-bold text-white uppercase tracking-[0.3em] animate-pulse">
                Decompiling Logic...
              </span>
           </div>
        </div>
      )}

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar { width: 10px; height: 10px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #333; border-radius: 5px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #444; }
        textarea { caret-color: #007acc; }
        ::selection { background-color: #264f78; color: #fff; }
        
        .font-code {
          font-family: 'JetBrains Mono', 'Source Code Pro', monospace !important;
        }
      `}</style>
    </div>
  );
}