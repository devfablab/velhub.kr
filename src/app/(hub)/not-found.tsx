import ErrorScreen from '@/components/ErrorScreen';

export default function NotFound() {
  return <ErrorScreen linkLabel="마이허브 홈으로 이동" backLink="/hub" errorCode={404} />;
}
