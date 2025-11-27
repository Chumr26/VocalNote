
export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  isPinned?: boolean;
  instructions?: string; // Custom AI rules for this specific note
}

export enum NoteActionType {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  NONE = 'NONE' // Used when the AI doesn't understand or it's just chat
}

export interface AIResponse {
  action: NoteActionType;
  targetNoteId?: string; // If updating or deleting
  data?: {
    title?: string;
    content?: string;
    tags?: string[];
    instructions?: string; // Updated instructions based on user command
  };
  feedback: string; // A short sentence confirming what was done
  transcript?: string; // What the AI heard
}
