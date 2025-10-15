import { SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import Link from "next/link";

export default function Header() {
  return (
    <header className="fixed top-0 left-0 w-full p-4 sm:p-6 z-10 bg-gradient-to-r from-blue-400/80 to-indigo-600/80 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl">
        <div className="flex justify-between items-center">
          <Link href="/" className="text-white text-xl font-bold">
            Splitr
          </Link>
          <div className="flex items-center space-x-4">
            <SignedOut>
              <Link
                href="/sign-in"
                className="text-white hover:text-gray-200 transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-500 transition-colors"
              >
                Get Started
              </Link>
            </SignedOut>
            <SignedIn>
              <UserButton afterSignOutUrl="/" />
            </SignedIn>
          </div>
        </div>
      </div>
    </header>
  );
}