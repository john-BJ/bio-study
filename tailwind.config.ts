import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F6F4EC",
        card: "#FFFFFF",
        inner: "#FAF8F1",
        ink: "#22201C",
        muted: "#8A8679",
        line: "#E7E2D4",
        primary: { DEFAULT: "#1E4A3D", dark: "#173A2F" },
        seal: "#A6433A",
        okbg: "#E9F0E6",
        okline: "#AFC7B4",
        okicon: "#3F6B52",
        badbg: "#FAEDE7",
        badline: "#E2C2B5",
        badicon: "#B4655A",
      },
      fontFamily: {
        serif: ['"Noto Serif SC"', '"Source Han Serif SC"', '"Songti SC"', "STSong", "SimSun", "serif"],
        sans: ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', '"Cascadia Mono"', "Consolas", "monospace"],
      },
      borderRadius: { card: "18px", opt: "10px" },
      boxShadow: { card: "0 1px 2px rgba(0,0,0,.04)" },
      maxWidth: { shell: "960px" },
    },
  },
  plugins: [],
};
export default config;
