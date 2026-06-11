export default function Message({
  sender,
  content,
  sources
}) {
 
  const isUser =
    sender === "user";
 
  return (
    <div
      style={{
        display: "flex",
        justifyContent:
          isUser
            ? "flex-end"
            : "flex-start",
        marginBottom: "20px"
      }}
    >
      <div
        style={{
          maxWidth: "75%",
          background:
            isUser
              ? "#2563eb"
              : "#1f2937",
          padding: "14px",
          borderRadius: "12px"
        }}
      >
        <div>{content}</div>
 
        {!isUser &&
          sources?.length > 0 && (
            <div
              style={{
                marginTop: "10px",
                fontSize: "12px",
                color: "#9ca3af"
              }}
            >
              <b>Sources</b>
 
              {sources.map(
                (source, index) => (
                  <div key={index}>
                    📄 {source.source}
                  </div>
                )
              )}
            </div>
          )}
      </div>
    </div>
  );
}
 