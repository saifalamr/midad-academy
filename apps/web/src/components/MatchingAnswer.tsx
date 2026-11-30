'use client';

import { useState } from 'react';

type Props = {
  left: string[];
  options: string[];
  images?: Record<string, string>;
  value: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
};

export default function MatchingAnswer({
  left,
  options,
  images,
  value,
  onChange,
  disabled,
}: Props) {
  const [selected, setSelected] = useState<
    { side: 'left'; index: number } | { side: 'right'; option: string } | null
  >(null);
  const [message, setMessage] = useState('');

  function connect(index: number, right: string) {
    if (disabled) return;
    const next = Array.from({ length: left.length }, (_, index) => value[index] ?? '');
    const previous = next.indexOf(right);
    if (previous !== -1) next[previous] = '';
    next[index] = right;
    onChange(next);
    setMessage(`وصلت ${left[index]} بـ ${right}.`);
    setSelected(null);
  }

  return (
    <div className="matching-answer">
      <p>اختر عنصرًا من أي عمود، ثم اختر ما يقابله. يمكنك تغيير الوصلة قبل التسليم.</p>
      <div className="matching-columns">
        <div aria-label="العناصر" className="matching-column">
          {left.map((label, index) => (
            <button
              key={index}
              type="button"
              className="matching-item"
              aria-pressed={selected?.side === 'left' && selected.index === index}
              disabled={disabled}
              onClick={() => {
                if (selected?.side === 'right') connect(index, selected.option);
                else {
                  setSelected({ side: 'left', index });
                  setMessage(`اختر المقابل لـ ${label}.`);
                }
              }}
            >
              <span>{label}</span>
              {value[index] && <small>↔ {value[index]}</small>}
            </button>
          ))}
        </div>
        <div aria-label="المقابلات" className="matching-column">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              className="matching-item"
              disabled={disabled}
              aria-pressed={selected?.side === 'right' && selected.option === option}
              onClick={() => {
                if (selected?.side === 'left') connect(selected.index, option);
                else {
                  setSelected({ side: 'right', option });
                  setMessage(`اختر ما يقابل ${option}.`);
                }
              }}
              aria-label={`وصل بـ ${option}`}
            >
              {images?.[option] && (
                // The API only accepts images assigned to this lesson by the admin.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={images[option]} alt={option} loading="lazy" />
              )}
              <span>{option}</span>
            </button>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="matching-status">
        {message || `وصلت ${value.filter(Boolean).length} من ${left.length}.`}
      </p>
    </div>
  );
}
