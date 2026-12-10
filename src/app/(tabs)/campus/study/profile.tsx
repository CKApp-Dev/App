import { useStudentSession } from '@/features/study/session';
import { ProfileFormScreen } from '@/features/study/profile-form';
import { ListScreen, Loading, Section } from '@/ui';

export default function ProfileRoute() {
  const session = useStudentSession();
  // The form starts from the saved details, so wait for them.
  if (session.status !== 'signedIn' || !session.student) {
    return <ListScreen><Section plain><Loading label="正在載入…" /></Section></ListScreen>;
  }
  return <ProfileFormScreen mode="edit" key={session.student.studentId} />;
}
