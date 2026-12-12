import { Metadata } from 'next';
import Container from '../container';
import ProfileSelect from './profileSelect';

export const metadata: Metadata = {
  title: '프로필 선택 - 데브허브',
  description: '프로필 선택 페이지',
};

export default function Page() {
  return (
    <Container>
      <ProfileSelect />
    </Container>
  );
}
