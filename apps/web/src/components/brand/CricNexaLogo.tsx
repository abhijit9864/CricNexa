'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';

interface CricNexaLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  mode?: 'monogram' | 'wordmark';
  showTagline?: boolean;
  showText?: boolean;
  className?: string;
}

const MONOGRAM_SRC = '/images/Sporty%20CN%20Cricket%20Monogram%20Logo.png';
const WORDMARK_SRC = '/images/CricNexa%20Cricket%20Logo.png';

/**
 * Displays the official CricNexa logos supplied by the project owner without
 * redesigning or altering them.
 * - `mode="monogram"` (default): renders the transparent CN monogram with no background box or wordmark text.
 * - `mode="wordmark"`: renders the full horizontal burgundy CricNexa banner logo.
 */
export function CricNexaLogo({
  variant = 'light',
  size = 'md',
  mode = 'monogram',
  showTagline = false,
  showText = false,
  className,
}: CricNexaLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (mode === 'wordmark' && !imgFailed) {
    const heightClass = size === 'sm' ? 'h-9' : size === 'lg' ? 'h-14' : 'h-11';
    return (
      <div
        className={cn(
          'inline-flex flex-col select-none',
          className,
        )}
      >
        <div
          className={cn(
            'inline-flex items-center rounded-xl overflow-hidden bg-[#3C0214] px-2 py-1',
            variant === 'light' && 'shadow-sm border border-burgundy/20',
          )}
        >
          <img
            src={WORDMARK_SRC}
            alt="CricNexa Official Logo"
            className={cn('w-auto object-contain', heightClass)}
            onError={() => setImgFailed(true)}
          />
        </div>
        {showTagline && (
          <span
            className={cn(
              'text-[10px] font-medium tracking-wider uppercase mt-1.5',
              variant === 'dark' ? 'text-rose/80' : 'text-charcoal-light',
            )}
          >
            The Future of Cricket
          </span>
        )}
      </div>
    );
  }

  const iconHeight = size === 'sm' ? 'h-12' : size === 'lg' ? 'h-16' : 'h-14';

  return (
    <div className={cn('inline-flex items-center gap-2 select-none', className)}>
      {!imgFailed ? (
        <img
          src={MONOGRAM_SRC}
          alt="CricNexa"
          className={cn('w-auto object-contain shrink-0', iconHeight)}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div
          className={cn(
            'relative rounded-xl flex items-center justify-center shrink-0 border font-display font-bold tracking-tighter',
            size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-12 w-12 text-base' : 'h-10 w-10 text-sm',
            variant === 'dark'
              ? 'bg-cream border-rose/40 text-burgundy'
              : 'bg-burgundy border-burgundy text-cream',
          )}
        >
          CN
        </div>
      )}
      {showText && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'font-display font-bold tracking-tight',
              size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg',
              variant === 'dark' ? 'text-cream' : 'text-burgundy',
            )}
          >
            Cric<span className={variant === 'dark' ? 'text-rose' : 'text-crimson'}>Nexa</span>
          </span>
          {showTagline && (
            <span
              className={cn(
                'text-[10px] font-medium tracking-wider uppercase mt-0.5',
                variant === 'dark' ? 'text-rose/80' : 'text-charcoal-light',
              )}
            >
              The Future of Cricket
            </span>
          )}
        </div>
      )}
    </div>
  );
}
