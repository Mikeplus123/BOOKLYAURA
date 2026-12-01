import Link from "next/link";
import { Bukla } from "@/components/Bukla";

export default function NotFound() {
  return (
    <main id="main" className="container narrow page center">
      <div className="empty-bukla">
        <Bukla pose="confused" size={140} />
      </div>
      <p className="eyebrow">404</p>
      <h1 className="page-title">Bu sahifa topilmadi</h1>
      <p className="page-lead">Ehtimol, havola eskirgan. Kutubxonadan boshqa dars tanlang.</p>
      <Link href="/library" className="btn btn-primary">
        Kutubxonaga o‘tish
      </Link>
    </main>
  );
}
