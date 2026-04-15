export const metadata = {
  title: "Pokémon Frankenstein Draft",
  description: "Human-created concept, brought to life with AI-assisted code."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0b1220", color: "#eef2ff", fontFamily: "Arial, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
