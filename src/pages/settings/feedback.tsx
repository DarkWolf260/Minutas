import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  MessageSquarePlus,
  Send,
  ThumbsUp,
  Bug,
  Lightbulb,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { APP_VERSION } from './about/data';

type FeedbackType = 'sugerencia' | 'error' | 'elogio' | 'otro';

const FEEDBACK_TYPES: {
  value: FeedbackType;
  label: string;
  icon: typeof Bug;
}[] = [
  { value: 'sugerencia', label: 'Sugerencia', icon: Lightbulb },
  { value: 'error', label: 'Error / Bug', icon: Bug },
  { value: 'elogio', label: 'Elogio', icon: ThumbsUp },
  { value: 'otro', label: 'Otro', icon: MessageSquarePlus },
];

const PLACEHOLDERS: Record<FeedbackType, string> = {
  sugerencia: '¿Qué funcionalidad añadirías o cambiarías? Cuantos más detalles incluyas, más fácil será evaluarla.',
  error: 'Describe el error: ¿qué estabas haciendo? ¿qué ocurrió? ¿se repite siempre?',
  elogio: '¿Qué parte te resulta más útil en tu jornada?',
  otro: 'Escribe lo que quieras compartir...',
};

export default function FeedbackPage() {
  const [type, setType] = useState<FeedbackType>('sugerencia');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sentCount, setSentCount] = useState(0);

  const handleSend = async () => {
    const trimmed = message.trim();
    if (!trimmed) {
      toast.error('Escribe un mensaje antes de enviar');
      return;
    }

    setIsSending(true);
    try {
      const { error } = await supabase.from('feedback').insert({
        type,
        message: trimmed,
        app_version: APP_VERSION,
        created_at: new Date().toISOString(),
      });

      if (error) throw error;

      setSentCount((c) => c + 1);
      setMessage('');
      toast.success('Comentario enviado');
    } catch (err: unknown) {
      console.error('Feedback error:', err);
      toast.error('No se pudo enviar el comentario. Comprueba tu conexión.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="h-full w-full flex flex-col min-h-0 overflow-hidden bg-background">
      <ScrollArea className="flex-1 min-h-0" type="always">
        <div className="max-w-4xl mx-auto w-full p-4 sm:px-6 lg:px-8 py-6 space-y-5 pb-32">
          {sentCount > 0 && (
            <div className="flex items-center gap-2 p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <p className="text-xs sm:text-sm text-emerald-700 dark:text-emerald-400 font-medium">
                {sentCount === 1
                  ? 'Has enviado 1 comentario en esta sesión'
                  : `Has enviado ${sentCount} comentarios en esta sesión`}
              </p>
            </div>
          )}

          <Card className="shadow-none border-border/80 rounded-xl">
            <CardHeader className="pb-4 border-b border-border/60">
              <CardTitle className="text-base font-medium">Enviar comentarios</CardTitle>
              <CardDescription className="text-xs">
                Reporta un problema o propone mejoras para la plataforma (versión v{APP_VERSION})
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5 space-y-5">
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  Categoría
                </Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {FEEDBACK_TYPES.map(({ value, label, icon: Icon }) => {
                    const isSelected = type === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setType(value)}
                        className={cn(
                          'flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border transition-colors text-xs sm:text-sm font-medium',
                          isSelected
                            ? 'border-primary bg-primary/5 text-primary'
                            : 'border-border/70 bg-background text-muted-foreground hover:text-foreground hover:bg-muted/30'
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="feedback-msg" className="text-xs font-medium text-muted-foreground">
                  Mensaje
                </Label>
                <Textarea
                  id="feedback-msg"
                  placeholder={PLACEHOLDERS[type]}
                  className="min-h-[140px] resize-none rounded-lg"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={1000}
                />
                <p className="text-xs font-mono tabular-nums text-muted-foreground text-right">
                  {message.length}/1000
                </p>
              </div>

              <div className="flex justify-end">
                <Button
                  className="w-full sm:w-auto h-9 px-5 gap-2 rounded-lg font-medium"
                  onClick={handleSend}
                  disabled={isSending || !message.trim()}
                >
                  <Send className="h-4 w-4" />
                  {isSending ? 'Enviando...' : 'Enviar comentario'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </div>
  );
}
