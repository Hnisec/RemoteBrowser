import "@fontsource/inter";
import "@radix-ui/themes/styles.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import RootLayout from "@/root-layout";
import { client } from "@/steel-client";
import { env } from "@/env";

client.setConfig({
  baseUrl: env.VITE_API_URL,
});

function App() {
  return (
    <BrowserRouter basename="/ui">
      <Routes>
        <Route path="/sessions/:id" element={<RootLayout />} />
        <Route path="/" element={<RootLayout />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
