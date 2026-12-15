import React from 'react';
import { WhatsAppMarkdown } from '@/features/whatsapp';
import { cn } from '@/lib/utils';

interface FormattedReportContentProps {
  content?: string | null;
  emptyMessage?: string;
  label?: string;
  extraMeta?: React.ReactNode;
  scrollable?: boolean;
  className?: string;
}

export function FormattedReportContent({
  content,
  emptyMessage = 'Sin contenido de texto.',
  label,
  extraMeta,
  scrollable = false,
  className,
}: FormattedReportContentProps) {
  const text = (content || '').trim();
  const hasHeader = Boolean(label || extraMeta);

  const renderedBody = text ? (
    <div className="p-4 sm:p-6 text-xs sm:text-sm leading-relaxed text-foreground select-text font-sans">
      <WhatsAppMarkdown
        text={text}
        className="space-y-1.5 text-xs sm:text-sm leading-relaxed"
      />
    </div>
  ) : (
    <p className="p-4 sm:p-6 text-xs sm:text-sm text-muted-foreground">{emptyMessage}</p>
  );

  return (
    <div
      className={cn(
        'rounded-xl border border-border/80 bg-card overflow-hidden flex flex-col min-h-0',
        className
      )}
    >
      {hasHeader && (
        <div className="px-3.5 py-2 border-b bg-muted/30 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {label && (
              <span className="text-xs font-semibold text-muted-foreground truncate">
                {label}
              </span>
            )}
            {extraMeta}
          </div>
        </div>
      )}

      {scrollable ? (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          {renderedBody}
        </div>
      ) : (
        renderedBody
      )}
    </div>
  );
}
