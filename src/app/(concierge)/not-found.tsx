import ErrorScreen from '@/components/ErrorScreen';

export default function NotFound() {
  return <ErrorScreen linkLabel="컨시어지 홈으로 이동" backLink="/concierge" errorCode={404} />;
}
