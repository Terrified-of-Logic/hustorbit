import { COLLEGES, GRADES, INTERESTS } from '@hustorbit/data';
import type { CollegeId, Grade, Interest, Profile } from '@hustorbit/rules';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface ProfileDraft {
  college: CollegeId;
  grade: Grade;
  interests: Interest[];
}

/** 三格：学院、年级、兴趣。注册后填一次，之后在账号页改。 */
export function ProfileFields({ value, onChange }: { value: ProfileDraft; onChange: (next: ProfileDraft) => void }) {
  const toggleInterest = (interest: Interest) => {
    const interests = value.interests.includes(interest)
      ? value.interests.filter((item) => item !== interest)
      : [...value.interests, interest];
    onChange({ ...value, interests });
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label>学院</Label>
        <Select value={value.college} onValueChange={(college) => onChange({ ...value, college: college as CollegeId })}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {COLLEGES.map((college) => (
              <SelectItem key={college.id} value={college.id}>
                {college.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>年级</Label>
        <div className="grid grid-cols-4 gap-2">
          {GRADES.map((grade) => (
            <Button key={grade} type="button" variant={value.grade === grade ? 'default' : 'outline'} onClick={() => onChange({ ...value, grade })}>
              {grade}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>兴趣</Label>
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((interest) => (
            <Button
              key={interest}
              type="button"
              size="sm"
              variant={value.interests.includes(interest) ? 'default' : 'outline'}
              onClick={() => toggleInterest(interest)}
            >
              {interest}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">可多选，也可不选</p>
      </div>

      <div className="bg-muted/60 p-3 text-xs text-muted-foreground">
        这三项决定比赛推荐、培养方案和建议课程
      </div>
    </div>
  );
}

export function toProfile(draft: ProfileDraft): Profile {
  return { college: draft.college, grade: draft.grade, interests: draft.interests };
}
