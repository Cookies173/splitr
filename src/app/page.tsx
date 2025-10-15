import Header from "../components/Header";
import { SignedIn, SignedOut } from "@clerk/nextjs";
import Link from "next/link";

export default function Home() {
  return (
    <div className="relative min-h-screen bg-gray-900 text-white">
      <Header />
      <main className="flex flex-col items-center justify-center min-h-screen p-8 text-center">
        <div className="bg-white/10 backdrop-blur-md p-8 sm:p-12 rounded-2xl shadow-lg border border-gray-700">
          <h1 className="text-4xl sm:text-6xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-500">
            Stop Stressing Over Shared Bills
          </h1>
          <p className="mt-4 text-lg text-gray-300 max-w-xl mx-auto">
            From group trips to household expenses, Splitr makes it easy to track, split, and settle up your shared costs. Fair and square, every time.
          </p>
          <div className="mt-8">
            <SignedOut>
              <Link
                href="/sign-up"
                className="inline-block bg-indigo-600 text-white text-lg font-semibold px-8 py-3 rounded-lg hover:bg-indigo-500 transition-transform transform hover:scale-105"
              >
                Get Started for Free
              </Link>
            </SignedOut>
            <SignedIn>
              <Link
                href="/dashboard" // We will create this page next
                className="inline-block bg-indigo-600 text-white text-lg font-semibold px-8 py-3 rounded-lg hover:bg-indigo-500 transition-transform transform hover:scale-105"
              >
                Go to Your Dashboard
              </Link>
            </SignedIn>
          </div>
        </div>
      </main>
    </div>
  );
}