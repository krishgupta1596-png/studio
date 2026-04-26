import React from 'react';
import { cn } from '@/lib/utils';

interface CodeBlockProps {
  code: string;
  language?: string;
  className?: string;
}

export const CodeBlock = ({ code, language, className }: CodeBlockProps) => {
  return (
    <div className={cn("relative group overflow-hidden rounded-lg bg-black/40 border border-white/10", className)}>
      <div className="absolute top-0 left-0 right-0 h-8 bg-white/5 border-b border-white/5 flex items-center px-4 justify-between">
        <span className="text-[10px] font-headline uppercase tracking-widest text-white/40 font-bold">
          {language || 'code'}
        </span>
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/30" />
          <div className="w-2.5 h-2.5 rounded-full bg-amber-500/30" />
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/30" />
        </div>
      </div>
      <pre className="p-6 pt-12 overflow-x-auto text-sm leading-relaxed text-blue-100/90 font-code selection:bg-accent/30">
        <code>{code}</code>
      </pre>
    </div>
  );
};
