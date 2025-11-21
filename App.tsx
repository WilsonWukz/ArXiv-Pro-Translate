import React, { useState, useRef, useEffect } from 'react';
import { ArrowRight, Trash2, Copy, FileText, Sparkles, AlertCircle, Upload, Download, Printer, FileDown } from 'lucide-react';
import { marked } from 'marked';
import Header from './components/Header';
import Button from './components/Button';
import { streamTranslation, streamPdfTranslation } from './services/geminiService';
import { DEMO_TEXT } from './constants';
import { TranslationStatus } from './types';

type Mode = 'text' | 'pdf';

const App: React.FC = () => {
  const [mode, setMode] = useState<Mode>('text');
  const [sourceText, setSourceText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [status, setStatus] = useState<TranslationStatus>(TranslationStatus.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);

  const translatedRef = useRef<HTMLTextAreaElement>(null);
  const markdownRef = useRef<HTMLDivElement>(null);

  // Reset state when switching modes
  useEffect(() => {
    setSourceText('');
    setTranslatedText('');
    setStatus(TranslationStatus.IDLE);
    setError(null);
    setPdfFile(null);
    setFileName('');
  }, [mode]);

  const handleTranslate = async () => {
    if (mode === 'text' && !sourceText.trim()) return;
    if (mode === 'pdf' && !pdfFile) return;

    setStatus(TranslationStatus.TRANSLATING);
    setTranslatedText('');
    setError(null);

    try {
      if (mode === 'text') {
        await streamTranslation(sourceText, (chunk) => {
          setTranslatedText(prev => prev + chunk);
          if (translatedRef.current) {
             translatedRef.current.scrollTop = translatedRef.current.scrollHeight;
          }
        });
      } else {
        const base64 = await fileToBase64(pdfFile!);
        const mimeType = pdfFile!.type;
        await streamPdfTranslation(base64, mimeType, (chunk) => {
          setTranslatedText(prev => prev + chunk);
          // We don't auto-scroll for PDF mode anymore as we hide the preview during generation
        });
      }
      setStatus(TranslationStatus.COMPLETED);
    } catch (err) {
      console.error(err);
      setStatus(TranslationStatus.ERROR);
      setError("An error occurred during translation. Please check your API key, file size, or try again.");
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        // Remove "data:application/pdf;base64," prefix
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type !== 'application/pdf') {
        setError("Please upload a valid PDF file.");
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        setError("File size exceeds 50MB limit.");
        return;
      }
      setPdfFile(file);
      setFileName(file.name);
      setError(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!translatedText) return;
    setIsDownloading(true);

    // Store current scroll position
    const currentScrollY = window.scrollY;
    
    // 1. Create a temporary container
    const tempContainer = document.createElement('div');
    const htmlContent = marked.parse(translatedText) as string;
    
    // 2. Styles for the container
    // CRITICAL FIX: We make the container VISIBLE and on top of everything (z-index 99999).
    // This forces the browser to render the pixels, preventing blank PDFs.
    // We position it absolute at 0,0 to ensure full height capture.
    Object.assign(tempContainer.style, {
        position: 'absolute',
        top: '0',
        left: '0',
        width: '100%', 
        zIndex: '99999',   // Topmost
        backgroundColor: '#ffffff',
        padding: '40px',
        minHeight: '100vh',
        boxSizing: 'border-box',
        display: 'flex',
        justifyContent: 'center'
    });

    // 3. Inner content wrapper to simulate A4 width and Paper styling
    const innerWrapper = `
      <style>
        /* Paper Styling */
        .paper-content { 
            width: 100%; 
            max-width: 800px; /* Approx A4 width readable */
            font-family: 'Merriweather', 'Georgia', serif; /* Academic look */
            line-height: 1.8; 
            color: #000;
            margin: 0 auto;
        }
        
        /* Typography */
        h1, h2, h3, h4 { font-family: 'Inter', sans-serif; color: #000; margin-top: 1.5em; margin-bottom: 0.8em; font-weight: 700; page-break-after: avoid; }
        h1 { font-size: 28px; border-bottom: 2px solid #B31B1B; padding-bottom: 10px; margin-top: 0; }
        h2 { font-size: 22px; border-bottom: 1px solid #eee; padding-bottom: 5px; }
        h3 { font-size: 18px; }
        
        p { margin-bottom: 1.2em; text-align: justify; font-size: 14px; }
        
        /* Elements */
        code { background-color: #f3f4f6; padding: 2px 5px; border-radius: 4px; font-family: 'Courier New', monospace; font-size: 0.9em; border: 1px solid #ddd; }
        pre { background-color: #f8f9fa; padding: 15px; border-radius: 5px; border: 1px solid #ddd; white-space: pre-wrap; margin-bottom: 1.5em; page-break-inside: avoid; }
        blockquote { border-left: 4px solid #B31B1B; margin: 1.5em 0; padding-left: 20px; color: #444; font-style: italic; background: #fafafa; padding: 10px 20px; }
        
        /* Lists */
        ul, ol { margin-bottom: 1.2em; padding-left: 30px; }
        li { margin-bottom: 0.5em; }
        
        /* Tables & Images */
        table { width: 100%; border-collapse: collapse; margin-bottom: 1.5em; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; font-weight: bold; }
        img { max-width: 100%; height: auto; display: block; margin: 1em auto; page-break-inside: avoid; }

        /* Loading Overlay inside the PDF view */
        .generating-overlay {
            position: fixed;
            top: 20px;
            right: 20px;
            background: #B31B1B;
            color: white;
            padding: 10px 20px;
            border-radius: 30px;
            font-family: sans-serif;
            font-weight: bold;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            z-index: 100000;
        }
      </style>
      
      <div class="paper-content">
        <div class="generating-overlay">Generating PDF...</div>
        <div style="text-align: center; margin-bottom: 50px;">
            <h1 style="border:none; margin-bottom: 10px; color: #B31B1B;">
              ${fileName ? fileName.replace(/\.pdf$/i, '') : 'Translation Document'}
            </h1>
            <div style="font-size: 12px; color: #666; text-transform: uppercase; letter-spacing: 1px;">
              Translated by ArXiv Pro
            </div>
            <div style="margin-top: 20px; border-top: 1px solid #ccc; width: 100px; margin: 20px auto 0;"></div>
        </div>
        
        ${htmlContent}
      </div>
    `;

    tempContainer.innerHTML = innerWrapper;
    document.body.appendChild(tempContainer);
    
    // Scroll to top to ensure html2canvas starts from 0,0
    window.scrollTo(0, 0);

    // 4. Wait for content to settle (fonts, layouts)
    await new Promise(resolve => setTimeout(resolve, 1000));

    const opt = {
      margin:       15,
      filename:     fileName ? `CN_${fileName.replace(/\.pdf$/i, '')}.pdf` : 'translation.pdf',
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { 
          scale: 2, 
          useCORS: true, 
          scrollY: 0, // Force scroll to top for capture
          windowWidth: document.documentElement.scrollWidth // Ensure full width capture
      },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
      // 'css' mode is safer than 'avoid-all' which causes stack overflow
      pagebreak:    { mode: 'css' } 
    };

    try {
      // @ts-ignore
      await window.html2pdf().set(opt).from(tempContainer).save();
    } catch (e) {
      console.error("PDF Generation Error", e);
      setError("Failed to generate PDF. The document might be too large.");
    } finally {
      // Cleanup
      if (document.body.contains(tempContainer)) {
        document.body.removeChild(tempContainer);
      }
      // Restore scroll position
      window.scrollTo(0, currentScrollY);
      setIsDownloading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(translatedText);
  };

  const handleClear = () => {
    setSourceText('');
    setTranslatedText('');
    setStatus(TranslationStatus.IDLE);
    setError(null);
    setPdfFile(null);
    setFileName('');
  };

  const handleDemo = () => {
    if (mode === 'text') {
      setSourceText(DEMO_TEXT);
    } else {
      setMode('text');
      setSourceText(DEMO_TEXT);
    }
    setTranslatedText('');
    setStatus(TranslationStatus.IDLE);
    setError(null);
  };

  const renderMarkdown = (text: string) => {
    const html = marked.parse(text) as string;
    return { __html: html };
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />

      <main className="flex-1 flex flex-col max-w-7xl mx-auto w-full p-4 sm:px-6 lg:px-8 gap-6">
        
        {/* Mode Toggles */}
        <div className="flex justify-center">
          <div className="bg-white p-1 rounded-xl shadow-sm border border-gray-200 inline-flex">
            <button
              onClick={() => setMode('text')}
              className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${
                mode === 'text' 
                  ? 'bg-arxiv-primary text-white shadow-sm' 
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              Text Translation
            </button>
            <button
              onClick={() => setMode('pdf')}
              className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${
                mode === 'pdf' 
                  ? 'bg-arxiv-primary text-white shadow-sm' 
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              PDF Document
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-3 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center gap-2">
            {mode === 'text' && (
              <Button 
                variant="secondary" 
                onClick={handleDemo} 
                disabled={status === TranslationStatus.TRANSLATING}
                icon={<FileText size={16} />}
                className="text-xs"
              >
                Demo
              </Button>
            )}
            <Button 
              variant="ghost" 
              onClick={handleClear}
              disabled={status === TranslationStatus.TRANSLATING}
              icon={<Trash2 size={16} />}
              className="text-xs"
            >
              Clear
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {translatedText && status === TranslationStatus.COMPLETED && (
              <>
               <Button 
                variant="secondary" 
                onClick={handleCopy}
                icon={<Copy size={16} />}
                className="text-xs hidden sm:flex"
              >
                Copy Text
              </Button>
              {mode === 'pdf' && (
                <Button 
                  variant="primary" 
                  onClick={handleDownloadPdf}
                  icon={<FileDown size={16} />}
                  className="text-xs shadow-md animate-pulse-slow"
                  isLoading={isDownloading}
                >
                  Download PDF
                </Button>
              )}
              </>
            )}
            
            {status !== TranslationStatus.COMPLETED && (
                <Button 
                variant="primary" 
                onClick={handleTranslate} 
                isLoading={status === TranslationStatus.TRANSLATING}
                disabled={mode === 'text' ? !sourceText.trim() : !pdfFile}
                icon={<Sparkles size={16} />}
                className="w-full sm:w-auto"
                >
                {status === TranslationStatus.TRANSLATING 
                    ? (mode === 'pdf' ? 'Analyzing & Translating...' : 'Translating...') 
                    : (mode === 'text' ? 'Translate Text' : 'Translate PDF')
                }
                </Button>
            )}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2 text-sm animate-fade-in">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-[600px]">
          
          {/* Left Side: Input */}
          <div className="flex-1 flex flex-col bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden relative h-[600px] lg:h-auto">
             <div className="bg-gray-50 border-b border-gray-100 px-4 py-3 flex justify-between items-center">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                  {mode === 'text' ? 'Original Text' : 'Source File'}
                </span>
                {mode === 'text' && <span className="text-xs text-gray-400">{sourceText.length} chars</span>}
             </div>

             {mode === 'text' ? (
                <textarea
                  className="flex-1 w-full resize-none p-6 focus:outline-none font-serif text-gray-800 leading-relaxed text-base custom-scrollbar bg-white"
                  placeholder="Paste your arXiv paper abstract or sections here..."
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  spellCheck={false}
                />
             ) : (
               <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-50/50">
                  {pdfFile ? (
                    <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 text-center max-w-sm w-full">
                      <div className="bg-red-50 text-arxiv-primary w-16 h-16 rounded-xl flex items-center justify-center mx-auto mb-4">
                        <FileText size={32} />
                      </div>
                      <h3 className="font-semibold text-gray-900 truncate mb-1" title={fileName}>{fileName}</h3>
                      <p className="text-xs text-gray-500 mb-6">{(pdfFile.size / 1024 / 1024).toFixed(2)} MB • PDF Document</p>
                      <button 
                        onClick={() => { setPdfFile(null); setFileName(''); }}
                        className="text-sm text-red-600 hover:text-red-700 font-medium hover:underline"
                      >
                        Remove File
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center w-full h-full border-2 border-dashed border-gray-300 rounded-xl cursor-pointer bg-gray-50 hover:bg-gray-100 hover:border-arxiv-primary/50 transition-all group">
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                            <div className="bg-white p-4 rounded-full shadow-sm mb-4 group-hover:scale-110 transition-transform">
                              <Upload className="w-8 h-8 text-gray-400 group-hover:text-arxiv-primary" />
                            </div>
                            <p className="mb-2 text-sm text-gray-500 font-medium">Click to upload or drag and drop</p>
                            <p className="text-xs text-gray-400">PDF files (Max 50MB)</p>
                        </div>
                        <input 
                          type="file" 
                          className="hidden" 
                          accept="application/pdf"
                          onChange={handleFileUpload}
                        />
                    </label>
                  )}
               </div>
             )}
          </div>

          {/* Middle: Arrow (Desktop) */}
          <div className="hidden lg:flex flex-col justify-center text-gray-300">
            <ArrowRight size={24} />
          </div>

          {/* Right Side: Output */}
          <div className="flex-1 flex flex-col bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden relative h-[600px] lg:h-auto">
             <div className="bg-gray-50 border-b border-gray-100 px-4 py-3 flex justify-between items-center">
                <span className="text-xs font-semibold text-arxiv-primary uppercase tracking-wider">
                  {status === TranslationStatus.COMPLETED && mode === 'pdf' ? 'Download Ready' : 'Translation Result'}
                </span>
                {status === TranslationStatus.COMPLETED && (
                  <span className="text-xs text-green-600 font-medium flex items-center gap-1">
                    Completed
                  </span>
                )}
             </div>
            
            {/* Display Logic */}
            {mode === 'pdf' && status === TranslationStatus.TRANSLATING ? (
              // Hidden text streaming for PDF mode
               <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
                  <div className="relative w-24 h-24 mb-6">
                     <div className="absolute inset-0 border-4 border-gray-100 rounded-full"></div>
                     <div className="absolute inset-0 border-4 border-arxiv-primary border-t-transparent rounded-full animate-spin"></div>
                     <Sparkles className="absolute inset-0 m-auto text-arxiv-primary opacity-50 animate-pulse" size={32} />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Translating Document...</h3>
                  <p className="text-gray-500 max-w-md">
                    We are processing your PDF. This may take a minute depending on the length of the paper.
                    <br/><span className="text-xs mt-2 block text-gray-400">The file will be ready for download shortly.</span>
                  </p>
               </div>
            ) : (
              // Normal display logic
              translatedText ? (
                mode === 'text' ? (
                  <textarea
                    ref={translatedRef}
                    className="flex-1 w-full resize-none p-6 focus:outline-none font-serif text-gray-800 leading-relaxed text-base custom-scrollbar bg-white"
                    value={translatedText}
                    readOnly
                    placeholder="Translation will appear here..."
                  />
                ) : (
                  <div className="flex-1 flex flex-col w-full overflow-hidden bg-white relative">
                    {/* Preview Header for PDF */}
                     <div className="bg-blue-50 px-6 py-4 border-b border-blue-100 flex items-center gap-3">
                        <div className="bg-blue-100 p-2 rounded-full text-blue-600">
                           <FileDown size={20} />
                        </div>
                        <div className="flex-1">
                           <h4 className="text-sm font-semibold text-blue-900">Translation Complete</h4>
                           <p className="text-xs text-blue-700">Your translated document is ready. Preview below or download PDF.</p>
                        </div>
                        <Button 
                          variant="primary" 
                          onClick={handleDownloadPdf}
                          icon={<FileDown size={16} />}
                          isLoading={isDownloading}
                          className="text-xs"
                        >
                          Download PDF
                        </Button>
                     </div>

                     <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        <div 
                          id="markdown-output"
                          ref={markdownRef}
                          className="markdown-body font-serif"
                          dangerouslySetInnerHTML={renderMarkdown(translatedText)}
                        />
                     </div>
                  </div>
                )
              ) : (
                // Empty State
                 <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-6">
                    <div className="bg-gray-50 p-4 rounded-full mb-4">
                      <LanguagesIcon />
                    </div>
                    <p className="text-sm">
                      {mode === 'pdf' ? 'Upload a PDF to start' : 'Ready to translate'}
                    </p>
                 </div>
              )
            )}
            
            {/* Loading Indicator for TEXT mode only */}
            {status === TranslationStatus.TRANSLATING && mode === 'text' && (
              <div className="absolute bottom-4 right-4 z-10">
                <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-lg border border-gray-100 text-xs font-medium text-arxiv-primary animate-in slide-in-from-bottom-4">
                   <div className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                    </div>
                   Translating...
                </div>
              </div>
            )}
          </div>

        </div>

        <div className="text-center py-4 text-gray-400 text-xs">
          <p>Powered by Gemini 2.5 Flash • Supports arXiv LaTeX formatting</p>
        </div>
      </main>
    </div>
  );
};

const LanguagesIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="m5 8 6 6" />
    <path d="m4 14 6-6 2-3" />
    <path d="M2 5h12" />
    <path d="M7 2h1" />
    <path d="m22 22-5-10-5 10" />
    <path d="M14 18h6" />
  </svg>
);

export default App;