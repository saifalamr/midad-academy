import Image from 'next/image';

export default function MidadLogo({
  alt = 'أكاديمية مداد',
  className = '',
}: {
  alt?: string;
  className?: string;
}) {
  // Keep the original transparent artwork intact at every display size.
  return (
    <Image
      unoptimized
      loading="eager"
      src="/stitch/midad-logo.png"
      width={1049}
      height={667}
      alt={alt}
      className={`midad-logo ${className}`.trim()}
    />
  );
}
