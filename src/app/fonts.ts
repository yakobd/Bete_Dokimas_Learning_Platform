import { Noto_Sans_Ethiopic, Poppins } from "next/font/google";

// Self-hosted by next/font at build time: no request to Google from visitors.
export const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export const notoSansEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-ethiopic",
  display: "swap",
});

export const fontVariables = `${poppins.variable} ${notoSansEthiopic.variable}`;
