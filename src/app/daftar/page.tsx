import { Suspense } from "react";
import Register from "../../views/Register.tsx";

// useSearchParams (?role=) di Register membutuhkan Suspense boundary pada prerender.
export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <Register />
    </Suspense>
  );
}
