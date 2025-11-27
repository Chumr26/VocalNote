import React from 'react';

interface VoiceInputProps {
  isListening: boolean;
  isProcessing: boolean;
  onToggle: () => void;
  transcript: string; // This is now the RESULT transcript, not live
}

const VoiceInput: React.FC<VoiceInputProps> = ({ isListening, isProcessing, onToggle, transcript }) => {
  return (
    <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50 flex flex-col items-center gap-4 w-full max-w-md px-4">
      
      {/* Status Bubble */}
      {(isListening || isProcessing || transcript) && (
        <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700 px-6 py-4 rounded-2xl shadow-2xl w-full max-w-sm text-center transform transition-all duration-300">
          {isListening && (
            <div className="flex flex-col items-center">
               <div className="flex gap-1 mb-2 h-4 items-end">
                   <div className="w-1 bg-red-400 animate-[pulse_0.5s_ease-in-out_infinite] h-2"></div>
                   <div className="w-1 bg-red-400 animate-[pulse_0.5s_ease-in-out_infinite_0.1s] h-4"></div>
                   <div className="w-1 bg-red-400 animate-[pulse_0.5s_ease-in-out_infinite_0.2s] h-3"></div>
                   <div className="w-1 bg-red-400 animate-[pulse_0.5s_ease-in-out_infinite_0.3s] h-2"></div>
               </div>
               <p className="text-slate-200 text-sm font-medium">Đang nghe...</p>
               <p className="text-slate-500 text-xs mt-1">Chạm để kết thúc và xử lý</p>
            </div>
          )}

          {isProcessing && (
             <div className="flex items-center justify-center gap-2 text-indigo-400">
                <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
                <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                <span className="text-sm font-medium ml-2">AI đang phân tích giọng nói...</span>
             </div>
          )}

          {!isListening && !isProcessing && transcript && (
            <div className="animate-fade-in">
               <p className="text-xs text-slate-500 mb-1 uppercase tracking-wide">AI đã nghe:</p>
               <p className="text-slate-200 text-sm font-medium leading-relaxed">
                 "{transcript}"
               </p>
            </div>
          )}
        </div>
      )}

      {/* Main Mic Button */}
      <button
        onClick={onToggle}
        disabled={isProcessing}
        className={`
          relative flex items-center justify-center w-16 h-16 rounded-full transition-all duration-300 shadow-xl
          ${isListening 
            ? 'bg-red-500 text-white mic-pulse scale-110' 
            : 'bg-indigo-600 text-white hover:bg-indigo-500 hover:scale-105 active:scale-95'
          }
          ${isProcessing ? 'opacity-50 cursor-not-allowed bg-slate-600' : ''}
        `}
      >
         {isListening ? (
             <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
         ) : (
             <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="22"></line><line x1="8" y1="22" x2="16" y2="22"></line></svg>
         )}
      </button>
      
      {!isListening && !isProcessing && !transcript && (
         <p className="text-xs text-slate-500 font-medium">Chạm để ghi âm</p>
      )}
    </div>
  );
};

export default VoiceInput;
