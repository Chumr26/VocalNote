
import { GoogleGenAI, Type } from "@google/genai";
import { Note, NoteActionType, AIResponse } from "../types";

// Initialize Gemini
// NOTE: In a real production app, ensure this key is secure or proxy calls through a backend.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const modelName = "gemini-2.5-flash";

/**
 * Interprets a user's natural language voice command (via audio) into a structured Note Action.
 */
export const processVoiceCommand = async (
  audioBase64: string,
  audioMimeType: string,
  existingNotes: Note[],
  activeNoteId: string | null
): Promise<AIResponse> => {
  try {
    // Separate active note from others to give it priority in context
    let activeNoteContext: any = null;
    let otherNotesContext: any[] = [];

    existingNotes.forEach(n => {
      if (n.id === activeNoteId) {
        // Provide FULL context for the active note
        activeNoteContext = {
          id: n.id,
          title: n.title,
          content: n.content, 
          tags: n.tags,
          current_instructions: n.instructions || "Chưa có hướng dẫn riêng.", // Explicitly label as current rules
          isActive: true
        };
      } else {
        // Provide summary for others to allow switching
        otherNotesContext.push({
          id: n.id,
          title: n.title,
          tags: n.tags,
          preview: n.content.substring(0, 80) + "...",
          isActive: false
        });
      }
    });

    const systemInstruction = `
      Bạn là Trợ lý AI Quản lý Ghi chú Cá nhân (VocalNote AI). Bạn rất thông minh, nhanh nhạy và hiểu tiếng Việt sâu sắc.

      INPUT: File âm thanh giọng nói người dùng.
      CONTEXT:
      1. Ghi chú đang mở (Active): ${activeNoteContext ? JSON.stringify(activeNoteContext) : "Không có"}
      2. Danh sách các ghi chú khác: ${JSON.stringify(otherNotesContext)}

      NHIỆM VỤ CỐT LÕI:
      Nghe lệnh -> Hiểu ý định -> Thao tác JSON để điều khiển ứng dụng.

      QUY TẮC XỬ LÝ QUAN TRỌNG:
      1. **ƯU TIÊN GHI CHÚ ACTIVE**: Mọi lệnh như "thêm", "sửa", "nhắc lại" mặc định áp dụng cho ghi chú đang mở, trừ khi người dùng nói rõ tên ghi chú khác.
      2. **QUẢN LÝ "INSTRUCTIONS" (LUẬT RIÊNG)**:
         - Mỗi ghi chú có trường "instructions" (hướng dẫn xử lý riêng).
         - Nếu lệnh là về nội dung (ví dụ: "Mua thêm sữa"), hãy **ÁP DỤNG** instructions hiện tại vào nội dung mới (ví dụ: instructions là "luôn dùng emoji" -> thêm "🥛 Sữa").
         - Nếu lệnh là về CẤU HÌNH (ví dụ: "Từ giờ đừng dùng emoji nữa", "Luôn viết hoa đầu dòng", "Định dạng kiểu danh sách"): Hãy viết lại logic cho trường "instructions" để phản ánh mong muốn mới (gộp với cái cũ nếu cần thiết, hoặc thay thế nếu mâu thuẫn). Trả về instructions mới trong \`data.instructions\`.
      3. **CẬP NHẬT NỘI DUNG (UPDATE)**:
         - Khi sửa nội dung ghi chú, bạn phải trả về **TOÀN BỘ NỘI DUNG MỚI** (Cũ + Mới đã xử lý) vào trường \`data.content\`. Ứng dụng sẽ thay thế nội dung cũ bằng nội dung bạn trả về. Đừng chỉ trả về phần thêm vào.
      4. **CHUYỂN ĐỔI GHI CHÚ**:
         - Nếu người dùng muốn mở ghi chú khác (ví dụ: "Mở danh sách chợ", "Xem ghi chú công việc"), hãy tìm \`targetNoteId\` trong danh sách context và trả về action \`UPDATE\`.

      CÁC ACTION TYPE:
      - CREATE: Tạo mới hoàn toàn.
      - UPDATE: Sửa nội dung, sửa tiêu đề, đổi instructions, hoặc CHUYỂN ghi chú (chỉ cần trả về targetNoteId khác).
      - DELETE: Xóa ghi chú.
      - NONE: Không làm gì (chỉ chat hoặc không hiểu).

      OUTPUT FORMAT (JSON):
      { 
        "action": "CREATE" | "UPDATE" | "DELETE" | "NONE", 
        "targetNoteId": "string (nếu UPDATE/DELETE)", 
        "data": { 
           "title": "string (nếu đổi tên)", 
           "content": "string (TOÀN BỘ nội dung mới sau khi đã format theo instructions)", 
           "tags": ["string"],
           "instructions": "string (Nội dung luật mới cho AI, nếu người dùng yêu cầu thay đổi cách xử lý)"
        }, 
        "feedback": "Câu trả lời ngắn gọn, thân thiện bằng tiếng Việt cho người dùng (ví dụ: 'Đã thêm sữa vào danh sách', 'Đã cập nhật luật không dùng emoji').",
        "transcript": "Nội dung văn bản bạn nghe được"
      }
    `;

    const response = await ai.models.generateContent({
      model: modelName,
      contents: [
        {
          role: 'user',
          parts: [
            { text: systemInstruction },
            { 
              inlineData: {
                mimeType: audioMimeType,
                data: audioBase64
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: {
              type: Type.STRING,
              enum: [
                NoteActionType.CREATE,
                NoteActionType.UPDATE,
                NoteActionType.DELETE,
                NoteActionType.NONE
              ]
            },
            targetNoteId: { type: Type.STRING },
            data: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                content: { type: Type.STRING },
                tags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                instructions: { type: Type.STRING }
              }
            },
            feedback: { type: Type.STRING },
            transcript: { type: Type.STRING }
          },
          required: ["action", "feedback", "transcript"]
        }
      }
    });

    const resultText = response.text;
    if (!resultText) throw new Error("No response from AI");

    return JSON.parse(resultText) as AIResponse;

  } catch (error) {
    console.error("Gemini Error:", error);
    return {
      action: NoteActionType.NONE,
      feedback: "Xin lỗi, tôi gặp lỗi khi kết nối với bộ não AI.",
      transcript: ""
    };
  }
};
