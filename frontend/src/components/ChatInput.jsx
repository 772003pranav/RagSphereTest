import { useState } from "react";
import { IoSend } from "react-icons/io5";
 
export default function ChatInput({
  onSend
}) {
 
  const [question,
    setQuestion] =
    useState("");
 
  const handleSend = () => {
 
    if (!question.trim()) return;
 
    onSend(question);
 
    setQuestion("");
  };
 
  return (
    <div
      style={{
        display: "flex",
        gap: "10px",
        padding: "20px",
        borderTop:
          "1px solid #374151"
      }}
    >
      <input
        value={question}
        onChange={(e) =>
          setQuestion(
            e.target.value
          )
        }
        placeholder="Ask anything..."
        style={{
          flex: 1,
          padding: "14px",
          background: "#1f2937",
          border: "none",
          color: "white",
          borderRadius: "10px"
        }}
      />
 
      <button
        onClick={handleSend}
        style={{
          border: "none",
          padding: "14px",
          borderRadius: "10px",
          cursor: "pointer"
        }}
      >
        <IoSend />
      </button>
    </div>
  );
}
 