import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: { DEFAULT: "1rem", sm: "1.5rem", lg: "2rem" }, screens: { "2xl": "1360px" } },
    extend: {
      colors: {
        cream: "#FBF3EA",
        page: "#F3E6D3",
        gold: { DEFAULT: "#D4A24C", dark: "#87601F", light: "#EBCB8B" },
        ink: { DEFAULT: "#2B1B14", soft: "#4A362B" },
        muted: "#6F6155", // darkened from #8A7B6E so body text passes WCAG AA on cream
      },
      fontFamily: {
        // Headings site-wide use the bold geometric sans (Montserrat), matching the hero.
        serif: ["var(--font-sans)", "system-ui", "sans-serif"],
        // Playfair Display is kept only for the logo wordmark.
        display: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        ml: ["var(--font-ml)", "var(--font-sans)", "sans-serif"],
      },
      boxShadow: {
        soft: "0 10px 30px -12px rgba(43,27,20,.18)",
        card: "0 2px 10px rgba(43,27,20,.06), 0 18px 40px -24px rgba(43,27,20,.25)",
        book: "6px 10px 24px -6px rgba(43,27,20,.45)",
      },
      borderRadius: { "4xl": "2rem" },
      keyframes: {
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-8px)" } },
      },
      animation: {
        marquee: "marquee 35s linear infinite",
        shimmer: "shimmer 1.4s infinite",
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
