import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Chat from "./pages/Chat";
import Emails from "./pages/Emails";
import Memories from "./pages/Memories";
import Schedules from "./pages/Schedules";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Chat />} />
          <Route path="memories" element={<Memories />} />
          <Route path="emails" element={<Emails />} />
          <Route path="schedules" element={<Schedules />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
