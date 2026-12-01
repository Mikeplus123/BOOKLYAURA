import Link from "next/link";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <Logo size={26} />
          <p>Dunyo bestsellerlari — qisqa darslarda, inglizcha audio va o‘zbekcha tarjima bilan.</p>
        </div>
        <nav className="footer-links" aria-label="Pastki havolalar">
          <Link href="/library">Kutubxona</Link>
          <Link href="/premium">Premium</Link>
          <Link href="/me">Kitoblarim</Link>
          <Link href="/login">Kirish</Link>
        </nav>
        <nav className="footer-links footer-legal" aria-label="Huquqiy hujjatlar">
          <Link href="/privacy">Maxfiylik siyosati</Link>
          <Link href="/terms">Foydalanish shartlari</Link>
          <Link href="/account/delete">Hisobni o‘chirish</Link>
        </nav>
        <p className="footer-note">
          Bookly qisqacha mazmunlari kitob g‘oyalarini tanishtiradi va tushuntiradi — ular to‘liq kitobning o‘rnini bosmaydi. Har bir dars mualliflik huquqiga rioya qilgan holda tayyorlanadi.
        </p>
        <p className="footer-copy">© {new Date().getFullYear()} Bookly · Supernova’s loyihasi</p>
      </div>
    </footer>
  );
}
