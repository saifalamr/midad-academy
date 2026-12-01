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
        <div><strong>أكاديمية مداد</strong><span>رحلة عربية يشارك فيها طفلك بثقة.</span></div>
        <nav aria-label="روابط المساعدة">
          <Link href="/contact">تواصل معنا</Link>
          <Link href="/help">المساعدة</Link>
          <Link href="/privacy">سياسة الخصوصية</Link>
          <Link href="/terms">الشروط والأحكام</Link>
        </nav>
      </footer>
    </div>
  </HomeExperience>;
}
