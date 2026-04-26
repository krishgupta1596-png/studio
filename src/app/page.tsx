
"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CodeBlock } from '@/components/SyntaxSense/CodeBlock';
import { analyzeAndCorrectCode, type AnalyzeAndCorrectCodeOutput } from '@/ai/flows/analyze-and-correct-code';
import { detectLanguage } from '@/ai/flows/detect-language';
import { cn } from '@/lib/utils';
import Editor from '@monaco-editor/react';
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
  Sparkles,
  Zap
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
  'javascript', 'typescript', 'python', 'java', 'cpp', 'ruby', 'go', 'php', 'swift', 'html', 'css', 'sql', 'rust', 'c'
];

export default function SyntaxSensePage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const auth = useAuth();
  const { toast } = useToast();

  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState('// Type or paste your code here...\nconsole.log("Hello, SyntaxSense!");');
  const [errorInput, setErrorInput] = useState('');
  const [terminalOutput, setTerminalOutput] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [result, setResult] = useState<AnalyzeAndCorrectCodeOutput | null>(null);
  const [isExplorerOpen, setIsExplorerOpen] = useState(true);
  const [isManualLanguage, setIsManualLanguage] = useState(false);
  const [activeTab, setActiveTab] = useState<'terminal' | 'output'>('terminal');

  const editorRef = useRef<any>(null);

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

  // Auto-detection logic (debounced)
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
        if (err.message?.includes('429')) {
          console.warn('Auto-detect quota hit.');
        }
      } finally {
        setIsDetecting(false);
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
    setTerminalOutput(['Running script...', '> ' + language]);
    
    try {
      // Use AI to predict execution output/errors for the "terminal"
      const output = await analyzeAndCorrectCode({
        language,
        code,
        error: 'Predict execution output only.',
        output: ''
      });
      
      const simulatedOutput = [
        `[${new Date().toLocaleTimeString()}] Execution started...`,
        output.execution_analysis.status === 'success' ? 'Output:' : 'Error:',
        output.execution_analysis.status === 'success' ? '✓ Execution finished with no errors.' : `❌ ${output.execution_analysis.error_type}: ${output.execution_analysis.explanation}`,
        output.fixed_code === code ? '' : '\nTip: Try the "Diagnostic" button for a full fix.'
      ].filter(Boolean);

      setTerminalOutput(simulatedOutput);
    } catch (err) {
      setTerminalOutput(['Execution failed to simulate.', 'Please check your connection.']);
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
        title: isQuotaError ? "Quota Limit Reached" : "Analysis Failed",
        description: isQuotaError 
          ? "The AI tutor is busy. Please wait a few seconds." 
          : "The AI tutor couldn't process your code."
      });
    } finally {
      setIsAnalyzing(false);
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
            <X className="w-4 h-4 cursor-pointer hover:text-white transition-colors" onClick={() => setIsExplorerOpen(false)} />
          </div>
          
          <ScrollArea className="flex-1">
            <div className="py-2">
              <div className="flex items-center px-2 py-1 gap-1 text-[#cccccc] text-[11px] font-bold bg-[#37373d]/50">
                <ChevronDown className="w-4 h-4" />
                LEARNING CONTEXT
              </div>
              <div className="px-4 py-4 space-y-4">
                {result ? (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-[#858585] uppercase">Language</h4>
                      <p className="text-sm text-[#007acc] font-bold uppercase">{result.language_info.language}</p>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-[10px] font-bold text-[#858585] uppercase">Description</h4>
                      <p className="text-[11px] leading-relaxed text-[#cccccc] italic">{result.language_info.description}</p>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-[#858585] text-center py-10 px-4 border border-dashed border-[#333] rounded">
                    Start coding to unlock context.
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
                    className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#2a2d2e] cursor-pointer group transition-colors"
                  >
                    <FileText className="w-4 h-4 text-[#858585]" />
                    <p className="text-[11px] text-[#cccccc] truncate">index.{session.language.substring(0,2)}</p>
                  </div>
                ))}
              </div>
            </div>
          </ScrollArea>
        </aside>

        {/* Main Editor */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e] relative">
          <div className="h-9 bg-[#252526] flex items-center border-b border-[#1e1e1e] justify-between pr-4">
            <div className="flex items-center h-full">
              <div className="h-full bg-[#1e1e1e] px-4 flex items-center gap-2 border-r border-[#2b2b2b] min-w-[120px]">
                <FileCode className="w-4 h-4 text-[#007acc]" />
                <span className="text-[11px] text-[#cccccc]">main.{language.substring(0,2)}</span>
              </div>
            </div>

            {/* Moved Toolbar to Header */}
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
                  disabled={isRunning || !code.trim()}
                >
                  {isRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3 text-yellow-400" />}
                  RUN
                </Button>

                <Button 
                  size="sm" 
                  variant="ghost"
                  className="h-6 px-2 bg-[#007acc]/10 hover:bg-[#007acc]/20 text-[#007acc] text-[10px] font-bold rounded gap-1.5"
                  onClick={handleAnalyze}
                  disabled={isAnalyzing || !code.trim()}
                >
                  {isAnalyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current" />}
                  DIAGNOSTIC
                </Button>
              </div>
            </div>
          </div>

          <div className="flex-1 relative">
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
                lineDecorationsWidth: 10,
                lineNumbersMinChars: 3,
                automaticLayout: true,
                padding: { top: 10 },
                tabSize: 2,
              }}
            />
          </div>

          {/* Bottom Panel */}
          <div className="h-64 border-t border-[#2b2b2b] flex flex-col bg-[#1e1e1e]">
             <div className="h-9 flex items-center px-4 border-b border-[#2b2b2b] gap-6">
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
             </div>
             
             <div className="flex-1 p-4 font-code text-[12px] overflow-y-auto custom-scrollbar">
                {activeTab === 'terminal' ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[#858585] opacity-60">
                      <Terminal className="w-3 h-3" />
                      <span>Input an error manually if known:</span>
                    </div>
                    <textarea 
                      value={errorInput}
                      onChange={(e) => setErrorInput(e.target.value)}
                      placeholder="Paste stack trace or error here..."
                      className="w-full bg-transparent border-none p-0 text-[#f14c4c] h-32 focus-visible:ring-0 resize-none font-code text-[12px] placeholder:text-[#444]"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    {terminalOutput.map((line, i) => (
                      <div key={i} className={cn("leading-relaxed", line.includes('❌') || line.includes('Error:') ? "text-[#f14c4c]" : "text-[#cccccc]")}>
                        {line}
                      </div>
                    ))}
                    {!terminalOutput.length && <p className="text-[#444] italic">No execution logs yet. Click RUN to simulate.</p>}
                  </div>
                )}
             </div>
          </div>
        </main>

        {/* Right Panel: AI Results */}
        <aside className={cn(
          "bg-[#252526] border-l border-[#2b2b2b] flex flex-col transition-all duration-300 ease-in-out overflow-hidden shrink-0 z-40",
          result ? "w-[400px] opacity-100" : "w-0 opacity-0 border-none"
        )}>
          <div className="h-9 flex items-center px-4 text-[11px] uppercase tracking-wider font-bold text-[#bbbbbb] justify-between border-b border-[#2b2b2b] shrink-0 bg-[#252526]">
            <span className="flex items-center gap-2"><Bug className="w-4 h-4 text-[#007acc]" /> AI DEBUGGER</span>
            <X className="w-4 h-4 cursor-pointer hover:text-white" onClick={() => setResult(null)} />
          </div>

          {result && (
            <ScrollArea className="flex-1">
              <div className="p-5 space-y-6">
                <div className="space-y-2">
                  <Badge className={cn(
                    "text-[9px] uppercase tracking-tighter",
                    result.execution_analysis.status === 'success' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"
                  )}>
                    {result.execution_analysis.status}
                  </Badge>
                  <h4 className="text-sm font-bold text-white">{result.execution_analysis.error_type}</h4>
                  <p className="text-[12px] text-[#cccccc] bg-[#1e1e1e] p-3 rounded border border-[#333]">{result.execution_analysis.explanation}</p>
                </div>

                <div className="space-y-3">
                  <h5 className="text-[10px] font-bold text-[#858585] uppercase tracking-widest">Fixed Code</h5>
                  <CodeBlock 
                    code={result.fixed_code} 
                    language={language} 
                    className="bg-[#1e1e1e] border-[#333]"
                  />
                </div>

                <div className="p-4 bg-[#007acc]/10 border border-[#007acc]/20 rounded-lg">
                   <h5 className="text-[10px] font-bold text-[#007acc] uppercase mb-2 flex items-center gap-2">
                     <Sparkles className="w-3.5 h-3.5" /> TUTOR ADVICE
                   </h5>
                   <p className="text-[12px] text-[#cccccc] leading-relaxed italic">"{result.learning_tip}"</p>
                </div>
              </div>
            </ScrollArea>
          )}
        </aside>
      </div>

      <footer className="h-6 bg-[#007acc] flex items-center px-3 text-[11px] text-white justify-between shrink-0 z-50">
        <div className="flex items-center gap-4">
          <Monitor className="w-3.5 h-3.5" />
          <span>AI Tutor: {isAnalyzing ? 'Thinking...' : 'Ready'}</span>
        </div>
        <div className="flex items-center gap-4">
          <span>UTF-8</span>
          <span className="font-bold uppercase">{language}</span>
        </div>
      </footer>
    </div>
  );
}
