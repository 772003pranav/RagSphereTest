import {
  useEffect,
  useState
} from "react";
 
import UploadButton from "./UploadButton";
 
import {
  createSession,
  getSessions
} from "../services/sessionService";
 
export default function Sidebar({
  onSessionSelect
}) {
 
  const [sessions,
    setSessions] =
    useState([]);
 
  useEffect(() => {
    loadSessions();
  }, []);
 
  const loadSessions =
    async () => {
 
      const data =
        await getSessions();
 
      setSessions(data);
    };
 
  const handleNewChat =
    async () => {
 
      const session =
        await createSession();
 
      await loadSessions();
 
      onSessionSelect(
        session.session_id
      );
    };
 
  return (
    <div
      style={{
        width: "280px",
        background: "#111827",
        padding: "20px",
        height: "100vh",
        borderRight:
          "1px solid #374151"
      }}
    >
      <h2>RagSphere</h2>
 
      <div
        style={{
          marginTop: "20px"
        }}
      >
        <UploadButton />
      </div>
 
      <button
        onClick={handleNewChat}
        style={{
          width: "100%",
          marginTop: "20px",
          padding: "10px"
        }}
      >
        + New Chat
      </button>
 
      <div
        style={{
          marginTop: "25px"
        }}
      >
        <h3>Chats</h3>
 
        {sessions.map(
          (session) => (
            <div
              key={session.id}
              onClick={() =>
                onSessionSelect(
                  session.id
                )
              }
              style={{
                marginTop: "10px",
                cursor: "pointer"
              }}
            >
              💬 {session.title}
            </div>
          )
        )}
      </div>
    </div>
  );
}
 