'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Copy } from 'lucide-react';
import { WhatsAppMarkdown } from '@/features/whatsapp';

interface ReportPreviewProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  content: string;
  copyButtonText: string;
  onCopy: () => void;
  isMobile: boolean;
  title?: string;
}

export function ReportPreview({
  isOpen,
  onOpenChange,
  content,
  copyButtonText,
  onCopy,
  isMobile,
  title = 'Vista Previa del Reporte'
}: ReportPreviewProps) {
  if (isMobile) {
    return (
      <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="h-[95vh] rounded-t-xl flex flex-col gap-0 p-4 sm:p-6 overflow-hidden" hideClose>
          <SheetHeader className="text-left pb-3 shrink-0">
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription>Revisa el reporte generado.</SheetDescription>
          </SheetHeader>
          <div className="flex-1 min-h-0 border rounded-md bg-muted/40 dark:bg-muted/20 overflow-y-auto overscroll-contain">
            <div className="p-4 sm:p-5 text-xs sm:text-sm leading-relaxed text-foreground select-text font-sans">
              <WhatsAppMarkdown text={content} className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm leading-relaxed" />
            </div>
          </div>
          <SheetFooter className="mt-4 flex-row gap-2 shrink-0">
            <Button className="flex-1 gap-2" onClick={onCopy}>
              <Copy className="h-4 w-4" />
              {copyButtonText}
            </Button>
            <SheetClose asChild>
              <Button variant="secondary">Cerrar</Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="h-[85vh] max-h-[90vh] max-w-3xl flex flex-col gap-0 p-6 overflow-hidden">
        <DialogHeader className="pb-3 shrink-0">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Revisa el reporte generado tal como se verá en WhatsApp.</DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 border rounded-md bg-muted/40 dark:bg-muted/20 overflow-y-auto overscroll-contain">
          <div className="p-6 sm:p-8 text-sm sm:text-base leading-relaxed text-foreground select-text font-sans max-w-none">
            <WhatsAppMarkdown text={content} className="space-y-2 text-sm sm:text-base leading-relaxed" />
          </div>
        </div>
        <DialogFooter className="pt-4 flex items-center justify-end gap-2 w-full shrink-0">
          <Button onClick={onCopy} className="gap-2">
            <Copy className="h-4 w-4" />
            {copyButtonText}
          </Button>
          <DialogClose asChild>
            <Button variant="secondary">Cerrar vista previa</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
