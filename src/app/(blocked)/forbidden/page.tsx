import ErrorScreen from '@/components/ErrorScreen';
import ErrorTheme from './theme';

export default function Page() {
  return (
    <>
      <ErrorTheme />
      <ErrorScreen errorCode={403} />
    </>
  );
}
