import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'AI Business Automation Blueprint | Venius B.V.',
  description:
    'Open-source blueprint for automating business processes using AI, CRM, and workflow systems. Built for SMBs scaling operations.',
  keywords: [
    'business automation',
    'CRM system',
    'AI agents',
    'workflow automation',
    'process automation',
    'small business CRM',
    'invoice automation',
    'lead management',
  ],
  authors: [{ name: 'Venius B.V.', url: 'https://venius.nl' }],
  openGraph: {
    title: 'AI Business Automation Blueprint',
    description:
      'The ultimate system to automate your business operations using AI, CRM, and workflow automation.',
    url: 'https://github.com/veniusbv/ai-business-automation-blueprint',
    siteName: 'AI Business Automation Blueprint',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
