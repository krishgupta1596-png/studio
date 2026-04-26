import React from 'react';
import { Code2, Bug, Zap } from 'lucide-react';

export const Navbar = () => {
  return (
    <header className="border-b border-white/5 bg-background/80 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="bg-primary/20 p-2 rounded-xl border border-primary/30">
            <Zap className="w-6 h-6 text-accent" />
          </div>
          <span className="text-xl font-headline font-bold tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
            SyntaxSense
          </span>
        </div>
        
        <nav className="hidden md:flex items-center gap-6">
          <a href="#" className="text-sm font-medium text-white/60 hover:text-accent transition-colors">Documentation</a>
          <a href="#" className="text-sm font-medium text-white/60 hover:text-accent transition-colors">Examples</a>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
            <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            <span className="text-xs font-medium text-white/80">AI Active</span>
          </div>
        </nav>
      </div>
    </header>
  );
};
