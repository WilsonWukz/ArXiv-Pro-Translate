import React from 'react';
import { BookOpen, Languages, Github } from 'lucide-react';

const Header: React.FC = () => {
  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-arxiv-primary text-white p-2 rounded-lg shadow-sm">
            <BookOpen size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              ArXiv Pro <span className="text-arxiv-primary">Translator</span>
            </h1>
            <p className="text-xs text-gray-500 font-medium">Professional Academic Translation (EN → CN)</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-gray-50 rounded-full border border-gray-200 text-xs text-gray-600 font-medium">
            <Languages size={14} />
            <span>Powered by Gemini 2.5</span>
          </div>
          <a href="#" className="text-gray-400 hover:text-gray-600 transition-colors">
             <Github size={20} />
          </a>
        </div>
      </div>
    </header>
  );
};

export default Header;