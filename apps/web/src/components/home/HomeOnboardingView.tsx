import type { ExerciseDto } from '@kilo/shared';
import { MyLiftsPicker } from '@/components/lifts/MyLiftsPicker';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

interface HomeOnboardingViewProps {
  exercises: ExerciseDto[];
  selectedIds: string[];
  onChangeSelectedIds: (ids: string[]) => void;
  onSave: () => void;
  saving: boolean;
  error: string | null;
  onSkip: () => void;
}

export function HomeOnboardingView({
  exercises,
  selectedIds,
  onChangeSelectedIds,
  onSave,
  saving,
  error,
  onSkip,
}: HomeOnboardingViewProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-2 text-center">
        <Badge variant="emerald">Quick Setup</Badge>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Pick your regular gym lifts
        </h1>
        <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
          Choose the machines and exercises you rotate through so they live right on your Home
          screen for 1-tap logging. You can reorder or edit anytime.
        </p>
      </div>

      <Card>
        <MyLiftsPicker
          exercises={exercises}
          selectedIds={selectedIds}
          onChange={onChangeSelectedIds}
          onSave={onSave}
          saving={saving}
          error={error}
          secondaryAction={{
            label: 'Skip for now',
            onClick: onSkip,
          }}
        />
      </Card>
    </div>
  );
}
