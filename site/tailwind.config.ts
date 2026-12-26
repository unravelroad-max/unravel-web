import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

// "Valley bill" tokens from docs/REDESIGN.md. The values live in globals.css as CSS custom properties,
// so a palette swap is one block of variables. No opacity modifiers on these colours: use the muted token.
const config: Config = {
  // Hover styles only where a pointer can hover: on a phone they stick to the last thing tapped.
  future: { hoverOnlyWhenSupported: true },
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ground: { DEFAULT: "var(--ground)", alt: "var(--ground-alt)" },
        surface: { DEFAULT: "var(--surface)", sunken: "var(--surface-sunken)" },
        deep: { DEFAULT: "var(--deep)", alt: "var(--deep-alt)" },
        // Context colours: they follow the nearest .on-* class.
        ink: { DEFAULT: "var(--ink)", muted: "var(--ink-muted)" },
        line: "var(--line)",
        edge: "var(--edge)",
        hover: "var(--hover)",
        accent: {
          DEFAULT: "var(--accent)",
          hover: "var(--accent-hover)",
          pressed: "var(--accent-pressed)",
          ink: "var(--accent-ink)",
        },
        danger: "var(--danger)",
        success: "var(--success)",
        scrim: "var(--scrim)",
        // Loader only (src/components/loader/ uses text-marking and bg-asphalt-900). Do not use anywhere else.
        asphalt: { 900: "#0d0f12" },
        marking: "#f1f3f5",
      },
      fontFamily: {
        // sans-serif-condensed is Android's own condensed face: while Barlow Condensed is still loading, the headline
        // keeps close to its final width there, so the hero does not jump when the web font lands.
        display: ["var(--font-display)", "Arial Narrow", "Roboto Condensed", "sans-serif-condensed", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      fontSize: {
        display: ["var(--text-display)", { lineHeight: "0.98", letterSpacing: "-0.01em" }],
        section: ["var(--text-section)", { lineHeight: "1.05" }],
        title: ["var(--text-title)", { lineHeight: "1.1" }],
        figure: ["var(--text-figure)", { lineHeight: "1" }],
        price: ["var(--text-price)", { lineHeight: "1" }],
        amount: ["var(--text-amount)", { lineHeight: "1.2" }],
        lead: ["var(--text-lead)", { lineHeight: "1.5" }],
      },
      // The one letter-spacing besides the display size's: buttons.
      letterSpacing: { button: "0.01em" },
      borderRadius: { control: "var(--radius-control)", card: "var(--radius-card)" },
      borderWidth: { control: "var(--border-control)" },
      boxShadow: { card: "var(--shadow-card)", float: "var(--shadow-float)", control: "var(--shadow-control)" },
      transitionDuration: { micro: "var(--dur-micro)", short: "var(--dur-short)", long: "var(--dur-long)" },
      transitionTimingFunction: { out: "var(--ease-out)" },
    },
  },
  plugins: [
    // Variants, not screens: a screen that is not a plain min-width would switch off max-sm and max-[…].
    plugin(({ addVariant }) => {
      // bar: the one-row top bar. lg, and also wide enough in em, so a desktop with the browser's font size
      // doubled gets the wrapping phone bar instead of buttons pushed off-screen.
      addVariant("bar", "@media (min-width: 1024px) and (min-width: 60em)");
      // tight: under 20em wide, which is a phone with its font size raised (a 320px phone at 16px is exactly 20em).
      // em in a media query follows the person's font size, so default phones never match.
      addVariant("tight", "@media (max-width: 19.99em)");
      // short: a phone on its side.
      addVariant("short", "@media (orientation: landscape) and (max-height: 480px) and (max-width: 1023px)");
    }),
  ],
};
export default config;
