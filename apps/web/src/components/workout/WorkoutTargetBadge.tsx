import type { ProgressionTarget } from '@kilo/shared';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function WorkoutTargetBadge({ target }: { target: ProgressionTarget | null }) {
  if (!target) return null;
  if (target.cues.includes('JOINT_CAUTION_CUE')) {
    return (
      <Badge variant="amber">
        <AlertTriangle className="h-3 w-3" />
        Joint Caution
      </Badge>
    );
  }
  if (target.cues.includes('PLATEAU_CUE')) {
    return (
      <Badge variant="amber">
        <AlertTriangle className="h-3 w-3" />
        Plateau Cue
      </Badge>
    );
  }
  switch (target.action) {
    case 'INCREASE_WEIGHT':
      return (
        <Badge variant="emerald">
          <TrendingUp className="h-3 w-3" />
          Bump Load
        </Badge>
      );
    case 'INCREASE_REPS':
      return <Badge variant="sky">+1 Rep Push</Badge>;
    case 'STEP_BACK':
      return <Badge variant="rose">Step Back</Badge>;
    case 'HOLD':
      return <Badge variant="neutral">Hold Load</Badge>;
    case 'BASELINE':
      return <Badge variant="neutral">Baseline</Badge>;
  }
}
