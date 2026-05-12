import AuthCard from "@/components/AuthCard";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
      <AuthCard mode="signin" />
    </main>
  );
}
