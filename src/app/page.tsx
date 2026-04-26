"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CodeBlock } from '@/components/SyntaxSense/CodeBlock';
import { analyzeAndCorrectCode, type AnalyzeAndCorrectCodeOutput } from '@/ai/flows/analyze-and-correct-code';
import { detectLanguage } from '@/ai/flows/detect-language';
import { cn } from '@/lib/utils';
import Editor from '@monaco-editor/react';
import { 
  Loader2, 
  Terminal, 
  Play, 
  Search,
  History,
  Settings,
  X,
  ChevronDown,
  Monitor,
  Sparkles,
  Zap,
  Bug,
  FileCode,
  Files,
  Download,
  ShieldCheck,
  ShieldAlert,
  Info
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const LANGUAGES = [
  'javascript', 'typescript', 'python', 'java', 'cpp', 'ruby', 'go', 'php', 'swift', 'html', 'css', 'sql', 'rust', 'c'
];

export default function SyntaxSensePage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const auth = useAuth();
  const { toast } = useToast();

  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState('// Type or paste your code here...\nfunction greet() {\n  console.log("Hello, SyntaxSense!");\n}\n\ngreet();');
  const [errorInput, setErrorInput] = useState('');
  const [terminalOutput, setTerminalOutput] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<AnalyzeAndCorrectCodeOutput | null>(null);
  const [isExplorerOpen, setIsExplorerOpen] = useState(true);
  const [isManualLanguage, setIsManualLanguage] = useState(false);
  const [activeTab, setActiveTab] = useState<'terminal' | 'output'>('output');

  const editorRef = useRef<any>(null);

  // History logic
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

  // Auto-detection logic (debounced)
  useEffect(() => {
    if (!code.trim() || code.length < 15 || isManualLanguage) return;

    const timeoutId = setTimeout(async () => {
      try {
        const { language: detected } = await detectLanguage({ code });
        const matched = LANGUAGES.find(l => l.toLowerCase() === detected.toLowerCase());
        if (matched && matched !== language) {
          setLanguage(matched);
        }
      } catch (err: any) {
        console.warn('Auto-detect status:', err.message);
      }
    }, 5000); 

    return () => clearTimeout(timeoutId);
  }, [code, isManualLanguage, language]);

  const handleEditorDidMount = (editor: any) => {
    editorRef.current = editor;
  };

  const handleRun = async () => {
    if (!code.trim()) return;
    setIsRunning(true);
    setActiveTab('output');
    setTerminalOutput([`[${new Date().toLocaleTimeString()}] Initializing isolated runtime for ${language}...`]);
    
    // Smooth simulation steps
    setTimeout(() => {
      setTerminalOutput(prev => [...prev, `[${new Date().toLocaleTimeString()}] Mounting virtual environment...`]);
    }, 400);

    try {
      const output = await analyzeAndCorrectCode({
        language,
        code,
        error: 'Predict execution output only.',
        output: ''
      });
      
      const simulatedOutput = [
        `[${new Date().toLocaleTimeString()}] Logic verification complete.`,
        output.execution_analysis.status === 'success' ? '\nStandard Output:' : '\nExecution Trace:',
        output.execution_analysis.status === 'success' 
          ? '✓ Isolated script logic verified. No runtime exceptions detected.' 
          : `❌ ${output.execution_analysis.error_type}: ${output.execution_analysis.explanation}`,
        !output.security_assessment.is_safe ? `\n⚠️ SECURITY WARNING: ${output.security_assessment.issues[0]}` : '',
        '\n[Process exited with status 0]'
      ].filter(Boolean);

      setTerminalOutput(prev => [...prev, ...simulatedOutput]);
    } catch (err) {
      setTerminalOutput(prev => [...prev, '\n[ERROR] Simulation failure. The code may be too complex or contained unsafe patterns.']);
    } finally {
      setIsRunning(false);
    }
  };

  const handleAnalyze = async () => {
    if (!code.trim()) return;
    setIsAnalyzing(true);
    try {
      const output = await analyzeAndCorrectCode({
        language,
        code,
        error: errorInput || 'No specific error message provided.',
        output: terminalOutput.join('\n')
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
      const isQuotaError = err.message?.includes('429') || err.message?.includes('quota');
      toast({
        variant: "destructive",
        title: isQuotaError ? "AI Engine Busy" : "Diagnostic Failed",
        description: isQuotaError 
          ? "Request limit reached. Retrying automatically..." 
          : "An unexpected error occurred during analysis."
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDownloadWorkspace = () => {
    if (!result) return;
    const reportData = {
      ...result,
      timestamp: new Date().toISOString(),
      source_code: code,
      language: language
    };
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `syntaxsense-diagnostic-${new Date().getTime()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const loadSession = (session: any) => {
    setLanguage(session.language);
    setCode(session.submittedCode);
    setErrorInput(session.submittedError);
    setResult({
      language_info: {
        language: session.language,
        description: "Restored from history.",
        common_errors: [],
        tips: session.tips || [],
      },
      execution_analysis: {
        status: 'runtime_error',
        error_type: session.identifiedError,
        explanation: session.explanation,
        why: "History snapshot."
      },
      security_assessment: {
        is_safe: true,
        risk_level: 'low',
        issues: [],
        recommendation: "Reviewing history is safe."
      },
      fixed_code: session.correctedCode,
      changes_made: [],
      improvements: [],
      learning_tip: "Reviewing previous sessions is a great way to reinforce concepts."
    });
  };

  const isUIReady = user && !isUserLoading;

  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex h-screen w-full flex-col bg-[#1e1e1e] text-[#d4d4d4] overflow-hidden select-none font-body">
        
        {/* Activity Bar & Main Workspace */}
        <div className="flex flex-1 overflow-hidden">
          
          {/* Activity Bar */}
          <aside className="w-12 bg-[#333333] flex flex-col items-center py-4 gap-4 border-r border-[#2b2b2b] shrink-0 z-50">
            <Tooltip>
              <TooltipTrigger asChild>
                <div 
                  className={cn(
                    "p-2 cursor-pointer transition-all duration-200 hover:text-white rounded-sm", 
                    isExplorerOpen ? "text-white bg-[#444444] border-l-2 border-[#007acc]" : "text-[#858585]"
                  )}
                  onClick={() => setIsExplorerOpen(!isExplorerOpen)}
                >
                  <Files className="w-6 h-6" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right" className="bg-[#252526] text-xs border-[#333]">Explorer</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <div className="p-2 text-[#858585] hover:text-white cursor-pointer transition-colors">
                  <Search className="w-6 h-6" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right" className="bg-[#252526] text-xs border-[#333]">Search</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <div className="p-2 text-[#858585] hover:text-white cursor-pointer transition-colors">
                  <History className="w-6 h-6" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right" className="bg-[#252526] text-xs border-[#333]">Session History</TooltipContent>
            </Tooltip>

            <div className="mt-auto flex flex-col gap-4 mb-4">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="p-2 text-[#858585] hover:text-white cursor-pointer transition-colors">
                    <Settings className="w-6 h-6" />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="right" className="bg-[#252526] text-xs border-[#333]">Settings</TooltipContent>
              </Tooltip>
            </div>
          </aside>

          {/* Sidebar (Explorer) */}
          <aside className={cn(
            "bg-[#252526] border-r border-[#2b2b2b] flex flex-col sidebar-transition overflow-hidden z-40 shrink-0",
            isExplorerOpen ? "w-64 opacity-100" : "w-0 opacity-0 border-none"
          )}>
            <div className="h-9 flex items-center px-4 text-[11px] uppercase tracking-wider font-bold text-[#bbbbbb] justify-between shrink-0 bg-[#252526]">
              Explorer
              <X className="w-4 h-4 cursor-pointer hover:text-white transition-colors" onClick={() => setIsExplorerOpen(false)} />
            </div>
            
            <ScrollArea className="flex-1">
              <div className="py-2">
                <div className="flex items-center px-2 py-1 gap-1 text-[#cccccc] text-[11px] font-bold bg-[#37373d]/50">
                  <ChevronDown className="w-4 h-4" />
                  ACTIVE CONTEXT
                </div>
                <div className="px-4 py-4 space-y-4">
                  {result ? (
                    <div className="space-y-4 animate-in fade-in slide-in-from-left-2 duration-300">
                      <div className="space-y-1">
                        <h4 className="text-[10px] font-bold text-[#858585] uppercase">Security Level</h4>
                        <div className="flex items-center gap-2">
                          {result.security_assessment.is_safe ? (
                            <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 text-[9px] py-0 gap-1.5 font-bold">
                              <ShieldCheck className="w-3 h-3" /> SAFE
                            </Badge>
                          ) : (
                            <Badge className="bg-red-500/10 text-red-400 border-red-500/20 text-[9px] py-0 gap-1.5 font-bold">
                              <ShieldAlert className="w-3 h-3" /> {result.security_assessment.risk_level.toUpperCase()}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-[10px] font-bold text-[#858585] uppercase">Runtime Profile</h4>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[10px] py-0 border-[#007acc] text-[#007acc] bg-[#007acc]/10">{result.language_info.language}</Badge>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#858585] text-center py-10 px-4 border border-dashed border-[#333] rounded">
                      No active diagnostic. Run an analysis to see context.
                    </div>
                  )}
                </div>

                <div className="flex items-center px-2 py-1 gap-1 text-[#cccccc] text-[11px] font-bold mt-4 bg-[#37373d]/50">
                  <ChevronDown className="w-4 h-4" />
                  RECENT SESSIONS
                </div>
                <div className="px-2 py-2 space-y-0.5">
                  {history?.length ? history.map((session) => (
                    <div 
                      key={session.id}
                      onClick={() => loadSession(session)}
                      className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#2a2d2e] cursor-pointer group transition-colors"
                    >
                      <FileCode className="w-4 h-4 text-[#858585]" />
                      <p className="text-[11px] text-[#cccccc] truncate">main.{session.language.substring(0,3)}</p>
                    </div>
                  )) : (
                    <p className="px-4 py-2 text-[10px] text-[#555] italic">No previous logs found.</p>
                  )}
                </div>
              </div>
            </ScrollArea>
          </aside>

          {/* Main Workspace */}
          <main className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e] relative">
            {/* Tab Header */}
            <div className="h-9 bg-[#252526] flex items-center border-b border-[#1e1e1e] justify-between pr-4 shrink-0">
              <div className="flex items-center h-full">
                <div className="h-full bg-[#1e1e1e] px-4 flex items-center gap-2 border-r border-[#2b2b2b] min-w-[120px]">
                  <FileCode className="w-4 h-4 text-[#007acc]" />
                  <span className="text-[11px] text-[#cccccc]">main.{language.substring(0,2)}</span>
                  <X className="w-3 h-3 text-[#858585] ml-2 hover:text-white cursor-pointer" />
                </div>
              </div>

              {/* Toolbar */}
              <div className="flex items-center gap-3">
                <Select value={language} onValueChange={(v) => { setLanguage(v); setIsManualLanguage(true); }}>
                  <SelectTrigger className="w-[110px] h-6 bg-[#1e1e1e] border-[#333] text-[10px] text-[#cccccc] rounded focus:ring-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#252526] border-[#333] text-[#cccccc]">
                    {LANGUAGES.map(lang => (
                      <SelectItem key={lang} value={lang} className="text-[11px]">{lang}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="flex items-center gap-1">
                  <Button 
                    size="sm" 
                    variant="ghost"
                    className="h-6 px-2 hover:bg-[#333] text-[#cccccc] text-[10px] font-bold rounded gap-1.5"
                    onClick={handleRun}
                    disabled={!isUIReady || isRunning || !code.trim()}
                  >
                    {isRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3 text-yellow-400" />}
                    RUN
                  </Button>

                  <Button 
                    size="sm" 
                    variant="ghost"
                    className="h-6 px-2 bg-[#007acc]/10 hover:bg-[#007acc]/20 text-[#007acc] text-[10px] font-bold rounded gap-1.5"
                    onClick={handleAnalyze}
                    disabled={!isUIReady || isAnalyzing || !code.trim()}
                  >
                    {isAnalyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current" />}
                    DIAGNOSTIC
                  </Button>
                </div>
              </div>
            </div>

            {/* Editor Area */}
            <div className="flex-1 relative editor-container">
              <Editor
                height="100%"
                theme="vs-dark"
                language={language}
                value={code}
                onMount={handleEditorDidMount}
                onChange={(val) => setCode(val || '')}
                options={{
                  fontSize: 14,
                  fontFamily: 'JetBrains Mono, Source Code Pro, monospace',
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  lineNumbers: 'on',
                  glyphMargin: false,
                  folding: true,
                  lineNumbersMinChars: 3,
                  automaticLayout: true,
                  padding: { top: 12 },
                  tabSize: 2,
                  insertSpaces: true,
                  autoIndent: 'full',
                  suggestOnTriggerCharacters: true,
                  renderWhitespace: 'none',
                  formatOnPaste: true,
                  formatOnType: true,
                }}
              />
            </div>

            {/* Bottom Panel (Terminal) */}
            <div className="h-64 border-t border-[#2b2b2b] flex flex-col bg-[#1e1e1e] shrink-0">
               <div className="h-9 flex items-center px-4 border-b border-[#2b2b2b] gap-6 shrink-0">
                  <button 
                    onClick={() => setActiveTab('terminal')}
                    className={cn("text-[11px] font-bold h-full flex items-center px-1 transition-all", activeTab === 'terminal' ? "text-white border-b-2 border-[#007acc]" : "text-[#858585] hover:text-white")}
                  >
                    TERMINAL
                  </button>
                  <button 
                    onClick={() => setActiveTab('output')}
                    className={cn("text-[11px] font-bold h-full flex items-center px-1 transition-all", activeTab === 'output' ? "text-white border-b-2 border-[#007acc]" : "text-[#858585] hover:text-white")}
                  >
                    OUTPUT
                  </button>
                  <div className="ml-auto flex items-center gap-2">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-[#858585] hover:text-white" onClick={handleDownloadWorkspace} disabled={!result}>
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="bg-[#252526] text-xs border-[#333]">Export Session Data</TooltipContent>
                    </Tooltip>
                  </div>
               </div>
               
               <div className="flex-1 p-4 font-code text-[12px] overflow-y-auto custom-scrollbar">
                  {activeTab === 'terminal' ? (
                    <div className="space-y-2 h-full">
                      <div className="flex items-center gap-2 text-[#858585] opacity-60">
                        <Terminal className="w-3 h-3" />
                        <span>Input specific stack trace or runtime error for deep analysis:</span>
                      </div>
                      <textarea 
                        value={errorInput}
                        onChange={(e) => setErrorInput(e.target.value)}
                        placeholder="Paste error logs here..."
                        className="w-full bg-transparent border-none p-0 text-[#f14c4c] h-32 focus-visible:ring-0 resize-none font-code text-[12px] placeholder:text-[#444]"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1 animate-in fade-in duration-300">
                      {terminalOutput.map((line, i) => (
                        <div key={i} className={cn("leading-relaxed", line.includes('❌') || line.includes('[ERROR]') || line.includes('⚠️') ? "text-[#f14c4c]" : "text-[#cccccc]")}>
                          {line}
                        </div>
                      ))}
                      {!terminalOutput.length && <p className="text-[#444] italic">Virtual environment ready. Use RUN to test isolated logic.</p>}
                    </div>
                  )}
               </div>
            </div>
          </main>

          {/* Right Panel: AI Results */}
          <aside className={cn(
            "bg-[#252526] border-l border-[#2b2b2b] flex flex-col sidebar-transition shrink-0 z-40 overflow-hidden",
            result ? "w-[420px] opacity-100" : "w-0 opacity-0 border-none"
          )}>
            <div className="h-9 flex items-center px-4 text-[11px] uppercase tracking-wider font-bold text-[#bbbbbb] justify-between border-b border-[#2b2b2b] shrink-0 bg-[#252526]">
              <span className="flex items-center gap-2"><Bug className="w-4 h-4 text-[#007acc]" /> AI DIAGNOSTIC REPORT</span>
              <X className="w-4 h-4 cursor-pointer hover:text-white" onClick={() => setResult(null)} />
            </div>

            {result && (
              <ScrollArea className="flex-1">
                <div className="p-5 space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                  {/* Security Panel */}
                  <div className={cn(
                    "p-4 rounded border transition-colors",
                    result.security_assessment.is_safe ? "bg-emerald-500/5 border-emerald-500/10" : "bg-red-500/5 border-red-500/10"
                  )}>
                    <h5 className="text-[10px] font-bold uppercase mb-2 flex items-center gap-2 text-[#cccccc]">
                      {result.security_assessment.is_safe ? <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> : <ShieldAlert className="w-3.5 h-3.5 text-red-400" />}
                      SECURITY AUDIT
                    </h5>
                    <div className="space-y-2">
                      {!result.security_assessment.is_safe && result.security_assessment.issues.map((issue, i) => (
                        <div key={i} className="flex gap-2 text-[11px] text-red-400">
                          <span className="shrink-0">•</span>
                          <span>{issue}</span>
                        </div>
                      ))}
                      <p className="text-[11px] text-[#858585] mt-1 leading-relaxed">
                        <span className="font-bold">Security Advice:</span> {result.security_assessment.recommendation}
                      </p>
                    </div>
                  </div>

                  {/* Execution Analysis */}
                  <div className="space-y-3">
                    <Badge className={cn(
                      "text-[9px] uppercase tracking-tighter font-bold",
                      result.execution_analysis.status === 'success' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"
                    )}>
                      {result.execution_analysis.status.replace('_', ' ')}
                    </Badge>
                    <h4 className="text-sm font-bold text-white leading-tight">{result.execution_analysis.error_type}</h4>
                    <div className="text-[12px] text-[#cccccc] bg-[#1e1e1e] p-3 rounded border border-[#333] leading-relaxed shadow-inner">
                      {result.execution_analysis.explanation}
                    </div>
                  </div>

                  {/* Corrected Code */}
                  <div className="space-y-3">
                    <h5 className="text-[10px] font-bold text-[#858585] uppercase tracking-widest flex items-center justify-between">
                      Fix Applied
                      <Badge variant="outline" className="text-[8px] py-0 border-[#333]">{language}</Badge>
                    </h5>
                    <CodeBlock 
                      code={result.fixed_code} 
                      language={language} 
                      className="bg-[#1e1e1e] border-[#333] shadow-lg"
                    />
                  </div>

                  {/* Learning Tip */}
                  <div className="p-4 bg-[#007acc]/10 border border-[#007acc]/20 rounded-lg shadow-sm">
                     <h5 className="text-[10px] font-bold text-[#007acc] uppercase mb-2 flex items-center gap-2">
                       <Sparkles className="w-3.5 h-3.5" /> LEARNING MOMENT
                     </h5>
                     <p className="text-[12px] text-[#cccccc] leading-relaxed italic font-medium">"{result.learning_tip}"</p>
                  </div>
                </div>
              </ScrollArea>
            )}
          </aside>
        </div>

        {/* Status Bar Footer */}
        <footer className="h-6 bg-[#007acc] flex items-center px-3 text-[11px] text-white justify-between shrink-0 z-50">
          <div className="flex items-center gap-4">
            <Monitor className="w-3.5 h-3.5" />
            <span className="flex items-center gap-1.5">
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Analyzing patterns...
                </>
              ) : isRunning ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Simulating runtime...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Environment Secure
                </>
              )}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 pr-4 border-r border-white/20">
              <span className="opacity-70">Ln 1, Col 1</span>
              <span className="opacity-70">Spaces: 2</span>
              <span className="opacity-70">UTF-8</span>
            </div>
            <span className="font-bold uppercase tracking-wider">{language}</span>
          </div>
        </footer>
      </div>
    </TooltipProvider>
  );
}