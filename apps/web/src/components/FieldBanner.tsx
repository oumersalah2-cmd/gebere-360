import { Sprout } from 'lucide-react';
import s from './field-banner.module.css';

export function FieldBanner({ title, description }: { title: string; description: string }) {
  return (
    <div className={s.banner}>
      <small>
        <Sprout size={18} /> Gebere 360
      </small>
      <h1 className="text-white">{title}</h1>
      <p>{description}</p>
      <svg aria-hidden="true" viewBox="0 0 380 180" preserveAspectRatio="xMaxYMax slice">
        <circle fill="#f1cb79" cx="261" cy="65" r="34" />
        <path d="M0 150 Q120 25 240 102 T400 74 V200H0Z" fill="#23634d" />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${148 + i * 8} Q120 ${24 + i * 8} 240 ${101 + i * 8} T400 ${73 + i * 8}`}
            stroke="#86bb86"
            fill="none"
            strokeWidth="1.3"
          />
        ))}
        <path d="M90 185 Q226 70 389 96 V200 Z" fill="#124635" />
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d={`M90 ${185 + i * 9} Q226 ${70 + i * 9} 389 ${96 + i * 9}`}
            stroke="#d4df9c"
            fill="none"
            strokeWidth="1.3"
          />
        ))}
      </svg>
    </div>
  );
}
