import Link from "next/link";
import { fontVariables } from "./fonts";

// Shown only for paths outside /am and /en that the proxy did not redirect
// (rare). Bilingual because we do not know the visitor's language here.
export default function RootNotFound() {
  return (
    <html lang="am" className={fontVariables}>
      <body>
        <main className="px-[18px] py-[60px] text-center">
          <h1 className="mb-2 text-[1.5rem]">ገጹ አልተገኘም · Page not found</h1>
          <p className="flex justify-center gap-4">
            <Link href="/am" className="font-semibold text-gold-deep underline">
              ወደ ዋና ገጽ
            </Link>
            <Link href="/en" className="font-semibold text-gold-deep underline">
              Back to home
            </Link>
          </p>
        </main>
      </body>
    </html>
  );
}
