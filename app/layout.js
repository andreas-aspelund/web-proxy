import './globals.css';

export const metadata = {
  title: 'Webproxy – læringsprosjekt',
  description: 'Se hva som skjer når en proxy henter en nettside for deg.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="no">
      <body>{children}</body>
    </html>
  );
}
