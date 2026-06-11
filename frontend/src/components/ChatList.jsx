export default function ChatList({
  sessions,
  onSelect
}) {
 
  return (
    <>
      {sessions.map(
        (session) => (
          <div
            key={session.id}
            onClick={() =>
              onSelect(session.id)
            }
            style={{
              cursor: "pointer",
              padding: "10px"
            }}
          >
            💬 {session.title}
          </div>
        )
      )}
    </>
  );
}
 