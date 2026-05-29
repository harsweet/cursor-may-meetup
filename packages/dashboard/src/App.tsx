import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { Layout } from "./components/Layout";
import { api } from "./api";

export default function App() {
  const [enabled, setEnabled] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    api
      .listThreads()
      .then((d) => setEnabled(d.enabled))
      .catch(() => setEnabled(false));
  }, []);

  return (
    <Layout enabled={enabled}>
      <Outlet context={{ enabled, setEnabled }} />
    </Layout>
  );
}
