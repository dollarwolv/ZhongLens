import Image from "next/image";
import chromeIcon from "@browser-logos/chrome/chrome_64x64.png";
import firefoxIcon from "@browser-logos/firefox/firefox_64x64.png";

const stores = [
  {
    name: "Chrome",
    icon: chromeIcon,
    url: "https://chromewebstore.google.com/detail/zhonglens/lielfhofccclphkljgmjlgbfojdklegd",
  },
  {
    name: "Firefox",
    icon: firefoxIcon,
    url: "https://addons.mozilla.org/firefox/addon/zhonglens/",
  },
];

export default function StoreLinks({ browser, firefoxAvailable }) {
  // Put the current browser first. Keep both choices for visitors on other devices.
  const choices = browser === "Firefox" ? [stores[1], stores[0]] : stores;

  return (
    <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
      {choices.map(({ name, icon, url }) => {
        const logo = <Image src={icon} width={26} height={26} alt="" unoptimized />;
        if (name === "Firefox" && !firefoxAvailable) {
          return (
            <span key={name} className="flex items-center gap-3 px-4 py-3 text-sm text-black/70">
              {logo} Firefox coming soon
            </span>
          );
        }

        const primary = browser === name || !firefoxAvailable;
        return (
          <a
            key={name}
            href={url}
            className={`inline-flex items-center gap-3 rounded-xl px-6 py-4 font-semibold shadow-md shadow-black/5 transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 ${primary ? "bg-black text-white" : "border border-black/10 bg-white text-black"}`}
          >
            {logo} Add to {name}
          </a>
        );
      })}
    </div>
  );
}
