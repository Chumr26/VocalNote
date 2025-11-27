
import React from 'react';
import { Note } from '../types';

interface NoteCardProps {
  note: Note;
  isActive?: boolean;
  onEdit: (note: Note) => void;
  onDelete: (id: string) => void;
  onActivate: (id: string) => void;
}

const NoteCard: React.FC<NoteCardProps> = ({ note, isActive, onEdit, onDelete, onActivate }) => {
  const hasInstructions = note.instructions && note.instructions.trim().length > 0;

  return (
    <div 
      onClick={() => onActivate(note.id)}
      className={`
        group relative rounded-xl p-5 border transition-all duration-300 flex flex-col justify-between cursor-pointer
        ${isActive 
          ? 'bg-slate-800/80 border-indigo-500 shadow-lg shadow-indigo-500/20 ring-1 ring-indigo-500/50' 
          : 'bg-slate-800 border-slate-700 hover:border-slate-600 hover:shadow-lg'
        }
      `}
    >
      {/* Active Indicator Badge */}
      {isActive && (
        <div className="absolute -top-3 left-4 bg-indigo-600 text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded-full shadow-md z-10 tracking-wider">
          Đang chọn
        </div>
      )}

      {/* AI Context Indicator */}
      {hasInstructions && (
        <div className="absolute -top-3 right-4 bg-slate-700 text-indigo-300 border border-indigo-500/30 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full shadow-md z-10 flex items-center gap-1" title={note.instructions}>
           <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>
           <span>AI Rules</span>
        </div>
      )}

      <div onClick={(e) => { e.stopPropagation(); onEdit(note); }}>
        <div className="flex justify-between items-start mb-2">
          <h3 className={`text-lg font-semibold line-clamp-1 ${isActive ? 'text-indigo-200' : 'text-slate-100'}`}>
            {note.title}
          </h3>
          {note.isPinned && (
             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>
          )}
        </div>
        <p className="text-slate-400 text-sm line-clamp-4 mb-4 whitespace-pre-wrap leading-relaxed">
          {note.content}
        </p>
      </div>

      <div className="flex items-center justify-between mt-auto pt-4 border-t border-slate-700/50">
        <div className="flex gap-2 flex-wrap">
          {note.tags.map(tag => (
            <span key={tag} className="text-xs px-2 py-1 rounded-full bg-slate-700/50 text-slate-300">
              #{tag}
            </span>
          ))}
        </div>
        <button 
          onClick={(e) => {
            e.stopPropagation();
            onDelete(note.id);
          }}
          className="opacity-0 group-hover:opacity-100 p-2 text-slate-500 hover:text-red-400 transition-opacity"
          aria-label="Xóa ghi chú"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
        </button>
      </div>
      
      <div className="absolute bottom-5 right-12 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          <span className="text-[10px] text-slate-600">
              {new Date(note.updatedAt).toLocaleDateString('vi-VN')}
          </span>
      </div>
    </div>
  );
};

export default NoteCard;
