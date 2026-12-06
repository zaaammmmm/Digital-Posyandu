import { Suspense } from "react";
import Login from "../../views/Login.tsx";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <Login />
    </Suspense>
  );
}
