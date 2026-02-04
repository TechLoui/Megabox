import { Suspense } from "react";
import ClientRegisterForm from "./client-register-form";

export default function ClientRegisterPage() {
  return (
    <Suspense fallback={<div className="mesh-bg min-h-screen" />}>
      <ClientRegisterForm />
    </Suspense>
  );
}

