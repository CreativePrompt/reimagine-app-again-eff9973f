import { Monitor, FileText, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LiveViewMode } from "@/lib/liveViewMode";

interface Props {
  value: LiveViewMode;
  onChange: (mode: LiveViewMode) => void;
}

/** Presenter-only view switch. Smart view automatically chooses from each selection's sentence count. */
export function LiveViewModeToggle({ value, onChange }: Props) {
  const item = (mode: LiveViewMode, label: string, Icon: typeof Monitor, title?: string) => (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onChange(mode)}
      aria-pressed={value === mode}
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
        value === mode ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-muted",
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
  return (
    <div className="inline-flex items-center gap-1 rounded-lg border bg-background p-1" role="group" aria-label="Audience view style">
      {item('slide', 'Sermon Slide', Monitor)}
      {item('document', 'Document View', FileText)}
      {item('smart', 'Smart View', Sparkles, 'Multi-verse Scripture and selections over two sentences use Document View; shorter selections use Sermon Slide')}
    </div>
  );
}
