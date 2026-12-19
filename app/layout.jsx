import "./style.css";
export const metadata = { title: "Tally · Payment reconciliation" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
