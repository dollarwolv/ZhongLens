import Image from "next/image";
import { headers } from "next/headers";
import { userAgent } from "next/server";
import StoreLinks from "../components/StoreLinks";
import { isFirefoxPublished } from "../lib/firefoxListing";
import { Keyboard, Brain, SquareMousePointer } from "lucide-react";

export default async function Home() {
  const { browser, device } = userAgent({ headers: await headers() });
  const firefoxAvailable = await isFirefoxPublished();
  const links = (
    <StoreLinks
      browser={device.type ? undefined : browser.name}
      firefoxAvailable={firefoxAvailable}
    />
  );

  return (
    <div className="bg-zhonglens-white text-black">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-8">
        <div className="flex items-center gap-3">
          <Image
            src="/icon_zi_full.png"
            width={64}
            height={64}
            alt="ZhongLens logo"
          />
          <span className="text-xl font-bold tracking-tight">ZhongLens</span>
        </div>

        <div className="flex items-center md:gap-8 gap-2">
          <a
            className="text-sm font-medium opacity-70 transition-opacity hover:opacity-100"
            href="#how-it-works"
          >
            How it works
          </a>
          <a
            className="text-sm font-medium opacity-70 transition-opacity hover:opacity-100"
            href="#use-cases"
          >
            Use Cases
          </a>
        </div>
      </nav>

      <section className="mx-auto max-w-4xl px-6 pb-24 pt-16 text-center">
        <h1 className="mb-8 text-5xl font-bold leading-[1.1] tracking-tight md:text-7xl">
          <span>Use A Pop-Up Dictionary </span>
          <span className="italic opacity-40">Anywhere.</span>
        </h1>

        <p className="mx-auto mb-10 max-w-3xl text-xl font-normal leading-relaxed opacity-70 md:text-2xl">
          With ZhongLens installed, hold{" "}
          <kbd className="whitespace-nowrap rounded-md border border-black/20 bg-white px-2 py-1 font-sans text-[0.85em] font-semibold shadow-sm">
            Shift
          </kbd>{" "}
          and hover over a Chinese word in a video, image or PDF to see its meaning.
        </p>

        <div className="mb-20">{links}</div>

        <div className="group relative">
          <div className="absolute -inset-1 rounded-4xl bg-linear-to-r from-gray-200 to-gray-300 blur opacity-25 transition duration-1000 group-hover:opacity-40 group-hover:duration-200"></div>
          <div className="relative w-full overflow-hidden rounded-2xl border border-black/5 bg-white shadow-2xl">
            <video
              src="/compressed_demo.mp4"
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
            />
          </div>
        </div>
      </section>

      <section
        className="mx-auto max-w-6xl border-t border-black/5 px-6 py-18"
        id="how-it-works"
      >
        <div className="grid gap-12 md:grid-cols-3">
          <div className="space-y-4">
            <Keyboard className="h-12 w-12" />
            <h3 className="text-xl font-bold">1. Hold Shift and hover</h3>
            <p className="leading-relaxed opacity-60">
              Point at the first character of a word and hold Shift briefly.
              ZhongLens reads the text around your cursor.
            </p>
          </div>

          <div className="space-y-4">
            <Brain className="h-12 w-12" />
            <h3 className="text-xl font-bold">2. Explore nearby words</h3>
            <p className="leading-relaxed opacity-60">
              Keep holding Shift and move along the line to see pronunciations
              and definitions. Release Shift to close.
            </p>
          </div>

          <div className="space-y-4">
            <SquareMousePointer className="h-12 w-12" />
            <h3 className="text-xl font-bold">3. Scan a full page</h3>
            <p className="leading-relaxed opacity-60">
              Prefer a shortcut? Press Ctrl + O or click Capture Tab. You can
              turn off Shift + hover in ZhongLens Settings → Dictionary.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-zhonglens-white py-24 text-center" id="use-cases">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="mb-8 md:mb-16 text-4xl font-bold">
            Built for Real Reading
          </h2>
          <div className="grid gap-8 md:grid-cols-3">
            <div className="rounded-3xl border border-black/5 bg-white p-8">
              <div className="relative mb-6 aspect-[4/3] overflow-hidden rounded-xl bg-gray-100">
                <Image
                  src="/manga.jpg"
                  alt="Image of a manga with the ZhongLens Chinese overlay."
                  fill
                  className="object-contain"
                />
              </div>
              <h4 className="mb-2 text-lg font-bold">Manhua &amp; Comics</h4>
              <p className="text-sm leading-relaxed opacity-60">
                Look up vertical or stylized text in raw scans without manual
                typing.
              </p>
            </div>

            <div className="rounded-3xl border border-black/5 bg-white p-8">
              <div className="relative mb-6 aspect-[4/3] overflow-hidden rounded-xl bg-gray-100">
                <Image
                  src="/zaijian.jpg"
                  alt="Image of a TV show with the ZhongLens Chinese overlay."
                  fill
                  className="object-contain"
                />
              </div>
              <h4 className="mb-2 text-lg font-bold">Hard-coded Subtitles</h4>
              <p className="text-sm leading-relaxed opacity-60">
                Select text directly from video frames on YouTube, Bilibili, or
                Netflix.
              </p>
            </div>

            <div className="rounded-3xl border border-black/5 bg-white p-8">
              <div className="relative mb-6 aspect-[4/3] overflow-hidden rounded-xl bg-gray-100">
                <Image
                  src="/textbook.jpg"
                  alt="Image of a Chinese textbook with the ZhongLens Chinese overlay."
                  fill
                  className="object-contain"
                />
              </div>
              <h4 className="mb-2 text-lg font-bold">PDFs &amp; Screenshots</h4>
              <p className="text-sm leading-relaxed opacity-60">
                Perfect for textbooks and system menus that block text
                interaction.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-6 pb-32 pt-12 text-center">
        <h2 className="mb-4 text-4xl font-bold">Get ZhongLens</h2>
        <p className="mb-8 text-lg text-black/65">
          Free for desktop browsers. No account needed.
        </p>
        {links}
      </section>
    </div>
  );
}
