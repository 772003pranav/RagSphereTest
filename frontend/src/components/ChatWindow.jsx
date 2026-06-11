import Message from "./Message";
import ChatInput from "./ChatInput";
import Loader from "./Loader";
 
export default function ChatWindow({
  messages,
  loading,
  onSend
}) {
 
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        height: "100vh"
      }}
    >
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "30px",
          maxWidth: "1000px",
          width: "100%",
          margin: "0 auto"
        }}
      >
        {messages.length === 0 && (
          <div
            style={{
              marginTop: "200px",
              textAlign: "center",
              color: "#9ca3af"
            }}
          >
            Upload a PDF and ask questions
          </div>
        )}
 
        {messages.map(
          (msg, index) => (
            <Message
              key={index}
              sender={msg.sender}
              content={msg.content}
              sources={msg.sources}
            />
          )
        )}
 
        {loading && (
          <Loader />
        )}
      </div>
 
      <ChatInput
        onSend={onSend}
      />
    </div>
  );
}
 