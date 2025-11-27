
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Note, NoteActionType } from './types';
import NoteCard from './components/NoteCard';
import VoiceInput from './components/VoiceInput';
import { processVoiceCommand } from './services/geminiService';

// Fallback if UUID lib fails or simplicity
const generateId = () => Math.random().toString(36).substr(2, 9);

function App() {
  // State
  const [notes, setNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  
  // Voice State
  const [isListening, setIsListening] = useState(false); // Recording
  const [isProcessing, setIsProcessing] = useState(false); // Sending/Analyzing
  const [transcript, setTranscript] = useState(''); // Result from AI
  const [feedback, setFeedback] = useState<string | null>(null);
  
  // Modal State for Manual Editing
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  // Refs for Media Recorder
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Load notes from local storage
  useEffect(() => {
    const saved = localStorage.getItem('vocalnote-notes');
    if (saved) {
      try {
        const parsedNotes = JSON.parse(saved);
        setNotes(parsedNotes);
        if (parsedNotes.length > 0) {
            // Find the most recently updated note to activate, or default to first
            const sorted = [...parsedNotes].sort((a: Note, b: Note) => b.updatedAt - a.updatedAt);
            setActiveNoteId(sorted[0].id);
        }
      } catch (e) {
        console.error("Failed to parse notes", e);
      }
    } else {
      const initId = generateId();
      setNotes([{
        id: initId,
        title: "Chào mừng đến với VocalNote",
        content: "Hệ thống AI mới đã được cập nhật!\n\nBạn có thể thiết lập 'Luật riêng' cho từng ghi chú.\nVí dụ: Với ghi chú này, hãy nói: 'Từ giờ hãy luôn thêm thời gian vào cuối mỗi dòng'.\n\nAI sẽ tự động học và lưu hướng dẫn đó vào phần cài đặt của ghi chú.",
        tags: ["hướng dẫn", "cập nhật"],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isPinned: true,
        instructions: "Luôn giải thích ngắn gọn và thân thiện."
      }]);
      setActiveNoteId(initId);
    }
  }, []);

  // Save notes to local storage
  useEffect(() => {
    localStorage.setItem('vocalnote-notes', JSON.stringify(notes));
  }, [notes]);

  // Helper to convert Blob to Base64
  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        // remove "data:audio/webm;base64," prefix
        resolve(result.split(',')[1]);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        await handleAudioProcess(audioBlob, mimeType);
        
        // Stop all tracks to release mic
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsListening(true);
      setTranscript(""); // Clear previous
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setFeedback("Không thể truy cập micro.");
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsListening(false);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleAudioProcess = async (audioBlob: Blob, mimeType: string) => {
    setIsProcessing(true);
    try {
      const base64Audio = await blobToBase64(audioBlob);
      const result = await processVoiceCommand(base64Audio, mimeType, notes, activeNoteId);
      
      setTranscript(result.transcript || ""); // Show what AI heard
      setFeedback(result.feedback);
      
      switch (result.action) {
        case NoteActionType.CREATE:
          if (result.data) {
            const newId = generateId();
            const newNote: Note = {
              id: newId,
              title: result.data.title || "Ghi chú mới",
              content: result.data.content || "",
              tags: result.data.tags || [],
              instructions: result.data.instructions || "",
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };
            setNotes(prev => [newNote, ...prev]);
            setActiveNoteId(newId);
          }
          break;

        case NoteActionType.UPDATE:
          if (result.targetNoteId) {
            setActiveNoteId(result.targetNoteId);
            if (result.data) {
                setNotes(prev => prev.map(note => {
                if (note.id === result.targetNoteId) {
                    return {
                        ...note,
                        title: result.data?.title !== undefined ? result.data.title : note.title,
                        content: result.data?.content !== undefined ? result.data.content : note.content,
                        tags: result.data?.tags !== undefined ? result.data.tags : note.tags,
                        instructions: result.data?.instructions !== undefined ? result.data.instructions : note.instructions, 
                        updatedAt: Date.now()
                    };
                }
                return note;
                }));
            }
          }
          break;

        case NoteActionType.DELETE:
          if (result.targetNoteId) {
            setNotes(prev => prev.filter(n => n.id !== result.targetNoteId));
            if (activeNoteId === result.targetNoteId) {
                setActiveNoteId(null);
            }
          }
          break;
          
        case NoteActionType.NONE:
        default:
          break;
      }

    } catch (e) {
      console.error(e);
      setFeedback("Lỗi xử lý âm thanh.");
    } finally {
      setIsProcessing(false);
      // Wait a bit before clearing feedback so user sees it
      setTimeout(() => setFeedback(null), 5000);
    }
  };

  // CRUD Handlers
  const handleDelete = (id: string) => {
    setNotes(prev => prev.filter(n => n.id !== id));
    if (activeNoteId === id) setActiveNoteId(null);
  };

  const handleUpdate = (updatedNote: Note) => {
      setNotes(prev => prev.map(n => n.id === updatedNote.id ? updatedNote : n));
      setEditingNote(null);
      setActiveNoteId(updatedNote.id);
  };

  const handleCreate = () => {
      const newId = generateId();
      const newNote = {
          id: newId,
          title: "Ghi chú mới",
          content: "",
          tags: [],
          createdAt: Date.now(),
          updatedAt: Date.now()
      };
      setNotes([newNote, ...notes]);
      setEditingNote(newNote);
      setActiveNoteId(newId);
  };

  const handleNoteClick = (note: Note) => {
      setActiveNoteId(note.id);
      setEditingNote(note);
  };

  const filteredNotes = notes.filter(n => 
    n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    n.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    n.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 pb-32 font-sans relative overflow-hidden">
      
      {/* Background Decor */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-0">
         <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"></div>
         <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="max-w-6xl mx-auto relative z-10">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row justify-between items-center mb-10 gap-4 pt-4">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 18.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z"/><path d="m16 22-4-4"/></svg>
             </div>
             <h1 className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
               VocalNote AI
             </h1>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="relative w-full md:w-64">
              <svg xmlns="http://www.w3.org/2000/svg" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <input 
                type="text" 
                placeholder="Tìm kiếm..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-800/50 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-slate-500"
              />
            </div>
            <button 
                onClick={handleCreate}
                className="hidden md:flex bg-slate-800 hover:bg-slate-700 text-slate-200 p-2 rounded-lg border border-slate-700 transition-colors"
                title="Tạo thủ công"
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
            </button>
          </div>
        </header>

        {/* Feedback Banner */}
        {feedback && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-fade-in-down w-full max-w-md px-4 text-center">
                <div className="bg-indigo-600/90 text-white px-6 py-3 rounded-full shadow-lg backdrop-blur-sm text-sm font-medium">
                    {feedback}
                </div>
            </div>
        )}

        {/* Notes Grid */}
        {notes.length === 0 ? (
           <div className="flex flex-col items-center justify-center h-96 text-slate-500">
               <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="mb-4 opacity-50"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M15 2H9a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1Z"/></svg>
               <p className="text-lg">Chưa có ghi chú nào.</p>
               <p className="text-sm">Chạm vào micro để tạo mới.</p>
           </div>
        ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredNotes.map(note => (
                <NoteCard 
                  key={note.id} 
                  note={note} 
                  isActive={note.id === activeNoteId}
                  onEdit={() => handleNoteClick(note)} 
                  onDelete={handleDelete}
                  onActivate={() => setActiveNoteId(note.id)}
                />
            ))}
            </div>
        )}
      </div>

      {/* Manual Edit Modal */}
      {editingNote && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <div className="bg-slate-800 w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-700 flex flex-col max-h-[90vh]">
                  <div className="p-6 flex-1 overflow-y-auto custom-scrollbar">
                      <input 
                          type="text" 
                          value={editingNote.title}
                          onChange={(e) => setEditingNote({...editingNote, title: e.target.value})}
                          className="w-full bg-transparent text-2xl font-bold text-slate-100 placeholder:text-slate-500 focus:outline-none mb-4"
                          placeholder="Tiêu đề"
                      />
                      <textarea 
                          value={editingNote.content}
                          onChange={(e) => setEditingNote({...editingNote, content: e.target.value})}
                          className="w-full bg-transparent text-slate-300 resize-none h-[40vh] focus:outline-none leading-relaxed mb-4"
                          placeholder="Bắt đầu nhập nội dung..."
                      />
                      
                      {/* Tags */}
                      <div className="mb-6">
                           <label className="text-xs text-slate-500 uppercase font-semibold mb-1 block">Thẻ (Tags)</label>
                           <input 
                              type="text"
                              value={editingNote.tags.join(', ')}
                              onChange={(e) => setEditingNote({...editingNote, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean)})}
                              placeholder="ví dụ: công việc, mua sắm"
                              className="w-full bg-slate-700/50 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500/50"
                           />
                      </div>

                      {/* AI Instructions */}
                      <div className="bg-indigo-900/20 p-4 rounded-xl border border-indigo-500/20">
                          <div className="flex items-center gap-2 mb-2">
                             <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-400"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>
                             <label className="text-xs text-indigo-300 uppercase font-semibold">Hướng dẫn riêng cho AI</label>
                          </div>
                          <p className="text-[10px] text-slate-400 mb-2">
                            Bạn có thể ra lệnh giọng nói để cập nhật mục này (ví dụ: "Từ giờ hãy luôn viết tắt cho ghi chú này").
                          </p>
                          <textarea 
                              value={editingNote.instructions || ""}
                              onChange={(e) => setEditingNote({...editingNote, instructions: e.target.value})}
                              placeholder="Ví dụ: Luôn thêm giá tiền vào cuối dòng, định dạng ngày tháng kiểu DD/MM..."
                              className="w-full bg-slate-900/50 rounded-lg px-3 py-2 text-sm text-indigo-100 placeholder:text-indigo-500/40 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 resize-none h-20"
                           />
                      </div>

                  </div>
                  <div className="p-4 border-t border-slate-700 flex justify-end gap-2 bg-slate-800/50 rounded-b-2xl">
                      <button 
                          onClick={() => setEditingNote(null)}
                          className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors"
                      >
                          Hủy
                      </button>
                      <button 
                          onClick={() => handleUpdate(editingNote)}
                          className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors"
                      >
                          Lưu
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Voice Interface */}
      <VoiceInput 
        isListening={isListening} 
        isProcessing={isProcessing} 
        onToggle={toggleListening} 
        transcript={transcript} 
      />
    </div>
  );
}

export default App;
