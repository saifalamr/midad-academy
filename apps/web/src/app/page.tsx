import HomeExperience from '@/components/HomeExperience';
import StitchHomeHeader from '@/components/StitchHomeHeader';
import StitchHomepageSections from '@/components/StitchHomepageSections';
import Link from 'next/link';
import './stitch-home.css';

export default function HomePage() {
  return <HomeExperience>
    <div className="stitch-home" dir="rtl" lang="ar">
      <StitchHomeHeader />
      <StitchHomepageSections />
      <footer className="stitch-footer">
        <div className="stitch-footer-inner">
          <div className="stitch-footer-grid">
            <div className="stitch-footer-brand"><strong>أكاديمية مداد</strong><span dir="ltr">MIDAD Academy</span><p>منصة تفاعلية لتعليم اللغة العربية للأطفال باللعب والحصص المباشرة.</p></div>
            <nav aria-label="المنصة"><strong>المنصة</strong><a className="footer-desktop-anchor" href="#benefits">المزايا</a><a className="footer-mobile-anchor" href="#benefits-mobile">المزايا</a><a className="footer-desktop-anchor" href="#courses">الدورات</a><a className="footer-mobile-anchor" href="#courses-mobile">الدورات</a><a className="footer-desktop-anchor" href="#games">الألعاب</a><a className="footer-mobile-anchor" href="#games-mobile">الألعاب</a></nav>
            <nav aria-label="لأولياء الأمور"><strong>لأولياء الأمور</strong><a className="footer-desktop-anchor" href="#parents">تقارير التقدم</a><a className="footer-mobile-anchor" href="#parents-mobile">تقارير التقدم</a><a className="footer-desktop-anchor" href="#faq">الأسئلة الشائعة</a><a className="footer-mobile-anchor" href="#faq-mobile">الأسئلة الشائعة</a><Link href="/contact">تحديد المستوى</Link></nav>
            <nav aria-label="المساعدة"><strong>المساعدة</strong><Link href="/contact">تواصل معنا</Link><Link href="/help">مركز المساعدة</Link></nav>
          </div>
          <div className="stitch-footer-bottom"><span>© 2026 أكاديمية مداد (MIDAD Academy). جميع الحقوق محفوظة.</span><nav aria-label="روابط قانونية"><Link href="/privacy">سياسة الخصوصية</Link><Link href="/terms">الشروط والأحكام</Link></nav></div>
        </div>
      </footer>
    </div>
  </HomeExperience>;
}
