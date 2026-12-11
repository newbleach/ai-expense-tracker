import './globals.css';

export const metadata = {
  title: 'Expense Tracker | จัดการรายรับรายจ่าย',
  description: 'แอปจัดการรายรับและรายจ่ายส่วนบุคคล พร้อมฐานข้อมูลและส่งออก CSV',
  applicationName: 'Expense Tracker'
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
