import React from 'react';
import { cn } from '@/lib/utils';

interface CodeBlockProps {
  code: string;
  language?: string;
  className?: string;
}

export const CodeBlock = ({ code, language, className }: CodeBlockProps) => {
  return (
    <div className={cn("relative group overflow-hidden border border-[#333] bg-[#1e1e1e] font-code rounded-md", className)}>
      <div className="h-8 bg-[#252526] border-b border-[#2b2b2b] flex items-center px-4 justify-between">
        <span className="text-[10px] uppercase tracking-widest text-[#858585] font-bold">
          {language || 'corrected_output'}
        </span>
        <div className="flex gap-1.5 opacity-40 group-hover:opacity-100 transition-opacity">
          <div className="w-2 h-2 rounded-full bg-[#333]" />
          <div className="w-2 h-2 rounded-full bg-[#333]" />
          <div className="w-2 h-2 rounded-full bg-[#333]" />
        </div>
      </div>
      <pre className="p-4 overflow-x-auto text-[12px] leading-relaxed text-[#d4d4d4] selection:bg-[#264f78] custom-scrollbar max-h-[400px]">
        <code className="whitespace-pre">{code}</code>
      </pre>
    </div>
  );
};