import ErrorScreen from '@/components/ErrorScreen';

export default function NotFound() {
  return <ErrorScreen linkLabel="홈으로 돌아가기" backLink="/" errorCode={404} />;
}
