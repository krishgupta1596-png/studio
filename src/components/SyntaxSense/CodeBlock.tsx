import React from 'react';
import { cn } from '@/lib/utils';

interface CodeBlockProps {
  code: string;
  language?: string;
  className?: string;
}

export const CodeBlock = ({ code, language, className }: CodeBlockProps) => {
  return (
    <div className={cn("relative group overflow-hidden rounded border border-[#333] bg-[#1e1e1e]", className)}>
      <div className="absolute top-0 left-0 right-0 h-8 bg-[#252526] border-b border-[#2b2b2b] flex items-center px-4 justify-between">
        <span className="text-[10px] font-code uppercase tracking-widest text-[#858585] font-bold">
          {language || 'code'}
        </span>
        <div className="flex gap-1.5 opacity-30">
          <div className="w-2 h-2 rounded-full bg-white" />
          <div className="w-2 h-2 rounded-full bg-white" />
          <div className="w-2 h-2 rounded-full bg-white" />
        </div>
      </div>
      <pre className="p-4 pt-10 overflow-x-auto text-[11px] leading-relaxed text-[#d4d4d4] font-code selection:bg-[#264f78]">
        <code>{code}</code>
      </pre>
    </div>
  );
};